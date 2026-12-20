const express = require('express');
const { z } = require('zod');
const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');
const { asyncHandler, validate } = require('../middleware/common');
const { authenticate, authorize } = require('../middleware/auth');
const { endOfDayIST } = require('../utils/logic');
const { homeworkPoints, setEvent } = require('../utils/points');
const { readPagination, paginate } = require('../utils/paginate');

const router = express.Router();
router.use(authenticate, authorize('TEACHER'));

const hwSchema = z.object({
  title: z.string().trim().min(3, 'Title is required'),
  description: z.string().optional().nullable(),
  standardId: z.string().uuid('Select a standard'),
  subjectId: z.string().uuid('Select a subject'),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Pick a due date'),
  attachmentUrl: z.string().trim().optional().nullable().or(z.literal('')),
  studentIds: z.array(z.string().uuid()).optional(), // empty/omitted = whole standard
});

const stateOf = (hw, sub) => {
  if (sub) return sub.status; // SUBMITTED | LATE | REVIEWED
  return new Date(hw.dueDate) < new Date() ? 'OVERDUE' : 'PENDING';
};

const resolveTargets = async (standardId, studentIds) => {
  const where = { standardId, status: 'ACTIVE', ...(studentIds?.length ? { id: { in: studentIds } } : {}) };
  const students = await prisma.student.findMany({ where, select: { id: true } });
  if (studentIds?.length && students.length !== new Set(studentIds).size) throw new ApiError(400, 'Some selected students are not in that standard');
  if (!students.length) throw new ApiError(400, 'There are no active students in that standard to assign this to');
  return students.map((s) => s.id);
};

const checkSubject = async (subjectId, standardId) => {
  const subject = await prisma.subject.findUnique({ where: { id: subjectId } });
  if (!subject || subject.standardId !== standardId) throw new ApiError(400, 'That subject is not taught in the selected standard');
};

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { page, pageSize } = readPagination(req.query);
    const where = {};
    if (req.query.standardId) where.standardId = String(req.query.standardId);
    if (req.query.subjectId) where.subjectId = String(req.query.subjectId);
    if (req.query.search) where.title = { contains: String(req.query.search), mode: 'insensitive' };

    const result = await paginate({
      prisma, model: 'homework', where, page, pageSize, orderBy: [{ dueDate: 'desc' }],
        include: {
          standard: { select: { name: true } },
          subject: { select: { name: true } },
          _count: { select: { targets: true, submissions: true } },
          submissions: { select: { status: true } },
        },
      });
    res.json({
      ...result,
      data: result.data.map(({ submissions, ...h }) => ({ ...h, reviewed: submissions.filter((s) => s.status === 'REVIEWED').length })),
    });
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const { page, pageSize } = readPagination(req.query);
    const hw = await prisma.homework.findUnique({
      where: { id: req.params.id },
      include: {
        standard: { select: { id: true, name: true } },
        subject: { select: { id: true, name: true } },
        _count: { select: { targets: true, submissions: true } },
      },
    });
    if (!hw) throw new ApiError(404, 'Homework not found');
    const studentPage = await paginate({ prisma, model: 'homeworkTarget', where: { homeworkId: hw.id }, orderBy: [{ student: { fullName: 'asc' } }], page, pageSize,
      include: { student: { select: { id: true, fullName: true, admissionNumber: true, submissions: { where: { homeworkId: hw.id }, take: 1 } } } },
    });
    const { _count, ...rest } = hw;
    res.json({
      data: {
        ...rest,
        studentsMeta: studentPage.meta,
        submissionCount: _count.submissions,
        reviewedCount: await prisma.homeworkSubmission.count({ where: { homeworkId: hw.id, status: 'REVIEWED' } }),
        students: studentPage.data.map((t) => { const sub = t.student.submissions[0] || null; const { submissions, ...student } = t.student; return { ...student, submission: sub, state: stateOf(hw, sub) }; }),
      },
    });
  })
);

router.post(
  '/',
  validate(hwSchema),
  asyncHandler(async (req, res) => {
    const d = req.body;
    await checkSubject(d.subjectId, d.standardId);
    const ids = await resolveTargets(d.standardId, d.studentIds);
    const hw = await prisma.homework.create({
      data: {
        title: d.title, description: d.description || null, standardId: d.standardId, subjectId: d.subjectId,
        dueDate: endOfDayIST(d.dueDate), attachmentUrl: d.attachmentUrl || null,
        targets: { create: ids.map((studentId) => ({ studentId })) },
      },
    });
    res.status(201).json({ data: hw, assignedTo: ids.length });
  })
);

router.put(
  '/:id',
  validate(hwSchema),
  asyncHandler(async (req, res) => {
    const d = req.body;
    await checkSubject(d.subjectId, d.standardId);
    const ids = await resolveTargets(d.standardId, d.studentIds);
    const prior = await prisma.homework.findUnique({ where: { id: req.params.id }, select: { attachmentUrl: true } });
    const hw = await prisma.$transaction(async (tx) => {
      const updated = await tx.homework.update({
        where: { id: req.params.id },
        data: {
          title: d.title, description: d.description || null, standardId: d.standardId, subjectId: d.subjectId,
          dueDate: endOfDayIST(d.dueDate), attachmentUrl: d.attachmentUrl || null,
        },
      });
      // Re-sync targets but never drop a student who has already submitted.
      const submitted = (await tx.homeworkSubmission.findMany({ where: { homeworkId: updated.id }, select: { studentId: true } })).map((s) => s.studentId);
      const keep = new Set([...ids, ...submitted]);
      await tx.homeworkTarget.deleteMany({ where: { homeworkId: updated.id, studentId: { notIn: [...keep] } } });
      await tx.homeworkTarget.createMany({ data: [...keep].map((studentId) => ({ homeworkId: updated.id, studentId })), skipDuplicates: true });
      return updated;
    });
    if (prior?.attachmentUrl && prior.attachmentUrl !== hw.attachmentUrl) require('../services/storage').deleteRemote(prior.attachmentUrl).catch((error) => console.error('Could not remove replaced homework attachment:', error.message));
    res.json({ data: hw });
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const homework = await prisma.homework.findUnique({ where: { id: req.params.id }, select: { attachmentUrl: true, submissions: { select: { fileUrl: true } } } });
    await prisma.$transaction(async (tx) => {
      const subs = await tx.homeworkSubmission.findMany({ where: { homeworkId: req.params.id }, select: { id: true } });
      await tx.pointEvent.deleteMany({ where: { source: 'HOMEWORK', sourceId: { in: subs.map((s) => s.id) } } });
      await tx.homework.delete({ where: { id: req.params.id } });
    });
    if (homework) {
      const { deleteRemote } = require('../services/storage');
      await Promise.all([homework.attachmentUrl, ...homework.submissions.map((s) => s.fileUrl)].filter(Boolean).map((url) => deleteRemote(url).catch((error) => console.error('Could not remove deleted homework attachment:', error.message))));
    }
    res.json({ message: 'Homework deleted' });
  })
);

const reviewSchema = z.object({ feedback: z.string().trim().max(1000).optional().nullable() });

router.put(
  '/:id/review/:studentId',
  validate(reviewSchema),
  asyncHandler(async (req, res) => {
    const sub = await prisma.homeworkSubmission.findUnique({
      where: { homeworkId_studentId: { homeworkId: req.params.id, studentId: req.params.studentId } }, include: { student: { select: { standardId: true } } },
    });
    if (!sub) throw new ApiError(404, 'This student has not submitted yet');
    const data = await prisma.$transaction(async (tx) => {
      const updated = await tx.homeworkSubmission.update({ where: { id: sub.id }, data: { status: 'REVIEWED', feedback: req.body.feedback || null, reviewedAt: new Date() } });
      await setEvent(tx, { studentId: sub.studentId, standardId: sub.student.standardId, source: 'HOMEWORK', sourceId: sub.id, points: homeworkPoints({ late: sub.status === 'LATE', reviewed: true, previousReviewed: sub.status === 'REVIEWED' }) });
      return updated;
    });
    res.json({ data });
  })
);

module.exports = router;
