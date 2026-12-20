const express = require('express');
const { z } = require('zod');
const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');
const { asyncHandler, validate } = require('../middleware/common');
const { authenticate, authorize } = require('../middleware/auth');
const { sessionsForStudentWhere } = require('../utils/scope');
const { buildStudentReport } = require('../utils/studentReport');
const { todayUtc, dateOnly, monthRange, attendancePct } = require('../utils/logic');
const upload = require('../middleware/upload');
const { uploadBuffer } = require('../services/storage');
const { homeworkPoints, setEvent } = require('../utils/points');
const { readPagination, paginate } = require('../utils/paginate');

const router = express.Router();
router.use(authenticate, authorize('STUDENT'));

// Ownership is structural: every query below is keyed by req.student.id, which comes from the
// verified token. No endpoint accepts a student id from the client, so another student's data
// is unreachable by design.
router.use(
  asyncHandler(async (req, res, next) => {
    if (!req.user.student) throw new ApiError(403, 'No student profile is linked to this account');
    const enrollments = await prisma.enrollment.findMany({ where: { studentId: req.user.student.id, leftAt: null }, select: { batchId: true } });
    req.student = req.user.student;
    req.batchIds = enrollments.map((e) => e.batchId);
    next();
  })
);

const sessionInclude = {
  subject: { select: { name: true } },
  batch: { select: { name: true } },
};

router.get(
  '/dashboard',
  asyncHandler(async (req, res) => {
    const today = todayUtc();
    const mine = sessionsForStudentWhere(req.student, req.batchIds);
    const [classes, targets, subs, exams, report] = await Promise.all([
      prisma.classSession.findMany({ where: { ...mine, classDate: today, status: { not: 'CANCELLED' } }, include: sessionInclude, orderBy: { startTime: 'asc' } }),
      prisma.homeworkTarget.findMany({ where: { studentId: req.student.id }, include: { homework: { include: { subject: { select: { name: true } } } } } }),
      prisma.homeworkSubmission.findMany({ where: { studentId: req.student.id }, select: { homeworkId: true } }),
      prisma.exam.findMany({
        where: { standardId: req.student.standardId, examDate: { gte: today } },
        include: { subject: { select: { name: true } } },
        orderBy: { examDate: 'asc' },
        take: 4,
      }),
      buildStudentReport(req.student.id),
    ]);
    const done = new Set(subs.map((s) => s.homeworkId));
    const pending = targets
      .filter((t) => !done.has(t.homeworkId))
      .map((t) => t.homework)
      .sort((a, b) => a.dueDate - b.dueDate)
      .slice(0, 5)
      .map((h) => ({ id: h.id, title: h.title, subject: h.subject.name, dueDate: h.dueDate, overdue: h.dueDate < new Date() }));

    res.json({
      student: report.student,
      todaysClasses: classes,
      pendingHomework: pending,
      pendingCount: targets.filter((t) => !done.has(t.homeworkId)).length,
      upcomingTests: exams,
      attendance: report.attendance,
      homework: report.homework,
      latestMarks: [...report.marks.trend].reverse().slice(0, 3),
      averageMarks: report.marks.average,
    });
  })
);

router.get(
  '/schedule',
  asyncHandler(async (req, res) => {
    const { page, pageSize } = readPagination(req.query);
    const from = req.query.from ? dateOnly(String(req.query.from)) : todayUtc();
    const to = req.query.to ? dateOnly(String(req.query.to)) : new Date(from.getTime() + 14 * 86400000);
    const result = await paginate({ prisma, model: 'classSession',
      where: { ...sessionsForStudentWhere(req.student, req.batchIds), classDate: { gte: from, lte: to } },
      include: sessionInclude,
      orderBy: [{ classDate: 'asc' }, { startTime: 'asc' }],
      page, pageSize,
    });
    res.json(result);
  })
);

const stateOf = (hw, sub) => (sub ? sub.status : hw.dueDate < new Date() ? 'OVERDUE' : 'PENDING');

router.get(
  '/homework',
  asyncHandler(async (req, res) => {
    const { page, pageSize } = readPagination(req.query);
    const now = new Date(); const state = req.query.state && String(req.query.state);
    const where = { studentId: req.student.id };
    if (state === 'PENDING' || state === 'OVERDUE') where.homework = { dueDate: state === 'PENDING' ? { gte: now } : { lt: now }, submissions: { none: { studentId: req.student.id } } };
    else if (['SUBMITTED', 'LATE', 'REVIEWED'].includes(state)) where.homework = { submissions: { some: { studentId: req.student.id, status: state } } };
    const result = await paginate({ prisma, model: 'homeworkTarget', where, page, pageSize,
      orderBy: [{ homework: { dueDate: 'desc' } }],
      include: { homework: { include: { subject: { select: { name: true } }, submissions: { where: { studentId: req.student.id }, take: 1 } } } },
    });
    res.json({ ...result, data: result.data.map((t) => { const h = t.homework; const sub = h.submissions[0] || null; return { id: h.id, title: h.title, subject: h.subject.name, dueDate: h.dueDate, state: stateOf(h, sub), hasFeedback: !!sub?.feedback }; }) });
  })
);

const loadOwnHomework = async (studentId, homeworkId) => {
  // 404 (not 403) when the homework was not assigned to this student: do not reveal it exists.
  const target = await prisma.homeworkTarget.findUnique({
    where: { homeworkId_studentId: { homeworkId, studentId } },
    include: { homework: { include: { subject: { select: { name: true } } } } },
  });
  if (!target) throw new ApiError(404, 'Homework not found');
  return target.homework;
};

router.get(
  '/homework/:id',
  asyncHandler(async (req, res) => {
    const hw = await loadOwnHomework(req.student.id, req.params.id);
    const sub = await prisma.homeworkSubmission.findUnique({ where: { homeworkId_studentId: { homeworkId: hw.id, studentId: req.student.id } } });
    res.json({ data: { ...hw, subject: hw.subject.name, state: stateOf(hw, sub), submission: sub } });
  })
);

const submitSchema = z
  .object({ text: z.string().trim().max(5000).optional().nullable(), fileUrl: z.string().trim().optional().nullable() })
  .refine((d) => d.text || d.fileUrl, { message: 'Write an answer or attach a file or link' });

router.post(
  '/homework/:id/submit',
  validate(submitSchema),
  asyncHandler(async (req, res) => {
    const hw = await loadOwnHomework(req.student.id, req.params.id);
    const key = { homeworkId_studentId: { homeworkId: hw.id, studentId: req.student.id } };
    const existing = await prisma.homeworkSubmission.findUnique({ where: key });
    if (existing?.status === 'REVIEWED') throw new ApiError(400, 'This homework has already been reviewed, so it can no longer be changed');

    const status = new Date() > hw.dueDate ? 'LATE' : 'SUBMITTED';
    const fields = { text: req.body.text || null, fileUrl: req.body.fileUrl || null, status, submittedAt: new Date() };
    const data = await prisma.$transaction(async (tx) => {
      const saved = await tx.homeworkSubmission.upsert({
        where: key,
        update: fields,
        create: { homeworkId: hw.id, studentId: req.student.id, ...fields },
      });
      await setEvent(tx, { studentId: req.student.id, standardId: req.student.standardId, source: 'HOMEWORK', sourceId: saved.id, points: homeworkPoints({ late: status === 'LATE' }) });
      return saved;
    });
    if (existing?.fileUrl && existing.fileUrl !== fields.fileUrl) require('../services/storage').deleteRemote(existing.fileUrl).catch((error) => console.error('Could not remove replaced submission file:', error.message));
    res.status(201).json({ data });
  })
);

router.get(
  '/attendance',
  asyncHandler(async (req, res) => {
    const { page, pageSize } = readPagination(req.query);
    const month = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/).parse(req.query.month || todayUtc().toISOString().slice(0, 7));
    const { from, to } = monthRange(month);
    const where = { studentId: req.student.id, session: { classDate: { gte: from, lt: to } } };
    const [result, statusCounts] = await Promise.all([paginate({ prisma, model: 'attendance', where, page, pageSize,
      include: { session: { select: { classDate: true, startTime: true, subject: { select: { name: true } } } } },
      orderBy: [{ session: { classDate: 'asc' } }],
    }), prisma.attendance.findMany({ where, select: { status: true } })]);
    res.json({
      month,
      percentage: attendancePct(statusCounts),
      ...result,
      data: result.data.map((r) => ({ date: r.session.classDate, time: r.session.startTime, subject: r.session.subject.name, status: r.status })),
    });
  })
);

router.get(
  '/marks',
  asyncHandler(async (req, res) => {
    const { page, pageSize } = readPagination(req.query);
    const report = await buildStudentReport(req.student.id, { page, pageSize });
    res.json({ data: report.marks });
  })
);

router.get(
  '/profile',
  asyncHandler(async (req, res) => {
    const s = await prisma.student.findUnique({
      where: { id: req.student.id },
      include: {
        user: { select: { username: true, email: true } },
        standard: { select: { name: true } },
        subjects: { include: { subject: { select: { name: true } } } },
        enrollments: { where: { leftAt: null }, include: { batch: { select: { name: true } } } },
      },
    });
    res.json({
      data: {
        fullName: s.fullName, admissionNumber: s.admissionNumber, username: s.user.username, email: s.user.email,
        profileImageUrl: s.profileImageUrl,
        standard: s.standard.name, schoolName: s.schoolName, guardianName: s.guardianName, guardianPhone: s.guardianPhone,
        subjects: s.subjects.map((x) => x.subject.name), batches: s.enrollments.map((e) => e.batch.name),
      },
    });
  })
);

router.put(
  '/profile/avatar',
  upload.single('file'),
  asyncHandler(async (req, res) => {
    const avatar = req.body.avatar;
    if (!req.file && !(typeof avatar === 'string' && /^avatar-[1-6]$/.test(avatar))) {
      throw new ApiError(400, 'Choose a photo or one of the available avatars');
    }
    if (req.file && !req.file.mimetype.startsWith('image/')) {
      if (req.file.path) require('fs').unlink(req.file.path, () => {});
      throw new ApiError(400, 'Profile photo must be an image');
    }
    const oldImage = (await prisma.student.findUnique({ where: { id: req.student.id }, select: { profileImageUrl: true } }))?.profileImageUrl;
    const stored = req.file?.buffer ? await uploadBuffer(req.file.buffer, { resourceType: 'image' }) : null;
    const profileImageUrl = stored?.secure_url || (req.file ? `/uploads/${req.file.filename}` : avatar);
    const updated = await prisma.student.update({
      where: { id: req.student.id },
      data: { profileImageUrl },
      select: { profileImageUrl: true },
    });
    if (oldImage !== profileImageUrl && oldImage?.includes('res.cloudinary.com')) {
      const publicId = oldImage.split('/').slice(-2).join('/').replace(/\.[^.]+$/, '');
      require('../services/storage').deleteRemote(publicId, 'image').catch((error) => console.error('Could not remove replaced profile image from Cloudinary:', error.message));
    }
    res.json({ data: updated });
  })
);

module.exports = router;
