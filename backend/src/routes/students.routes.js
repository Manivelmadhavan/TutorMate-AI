const express = require('express');
const bcrypt = require('bcrypt');
const crypto = require('crypto');
const { z } = require('zod');
const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');
const { asyncHandler, validate } = require('../middleware/common');
const { authenticate, authorize } = require('../middleware/auth');
const { attendancePct, round1 } = require('../utils/logic');
const { readPagination, paginate } = require('../utils/paginate');

const router = express.Router();
router.use(authenticate, authorize('TEACHER'));

const blankToNull = (v) => (v === '' || v === undefined ? null : v);

const base = z.object({
  fullName: z.string().trim().min(2, 'Full name is required'),
  admissionNumber: z.string().trim().min(1, 'Admission number is required'),
  username: z.string().trim().toLowerCase().min(3, 'Username must be at least 3 characters').regex(/^[a-z0-9._-]+$/, 'Use letters, numbers, dot, dash or underscore only'),
  email: z.string().trim().toLowerCase().email('Enter a valid email').optional().nullable().or(z.literal('')),
  password: z.string().min(8, 'Temporary password must be at least 8 characters'),
  standardId: z.string().uuid('Select a standard'),
  schoolName: z.string().optional().nullable(),
  dateOfBirth: z.string().optional().nullable().or(z.literal('')),
  gender: z.enum(['MALE', 'FEMALE', 'OTHER']).optional().nullable().or(z.literal('')),
  guardianName: z.string().optional().nullable(),
  guardianPhone: z.string().regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit mobile number').optional().nullable().or(z.literal('')),
  address: z.string().optional().nullable(),
  admissionDate: z.string().optional().nullable().or(z.literal('')),
  status: z.enum(['ACTIVE', 'INACTIVE']).default('ACTIVE'),
  subjectIds: z.array(z.string().uuid()).default([]),
  batchId: z.string().uuid().optional().nullable().or(z.literal('')),
});
const createSchema = base;
const updateSchema = base.omit({ password: true, username: true }).partial();

const include = {
  user: { select: { username: true, email: true, lastLoginAt: true, mustChangePassword: true } },
  standard: { select: { id: true, grade: true, name: true } },
  subjects: { include: { subject: { select: { id: true, name: true } } } },
  enrollments: { where: { leftAt: null }, include: { batch: { select: { id: true, name: true } } } },
};

const shape = (s) => ({
  ...s,
  subjects: s.subjects?.map((x) => x.subject),
  batches: s.enrollments?.map((e) => e.batch),
  enrollments: undefined,
});

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { search, standardId, batchId, status } = req.query;
    const { page, pageSize } = readPagination(req.query);
    const where = {};
    if (search) {
      const q = String(search);
      where.OR = [
        { fullName: { contains: q, mode: 'insensitive' } },
        { admissionNumber: { contains: q, mode: 'insensitive' } },
        { user: { username: { contains: q, mode: 'insensitive' } } },
      ];
    }
    if (standardId) where.standardId = String(standardId);
    if (status) where.status = String(status);
    if (batchId) where.enrollments = { some: { batchId: String(batchId), leftAt: null } };

    const result = await paginate({ prisma, model: 'student', where, include, orderBy: [{ standard: { grade: 'asc' } }, { fullName: 'asc' }], page, pageSize });
    res.json({ ...result, data: result.data.map(shape) });
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const s = await prisma.student.findUnique({ where: { id: req.params.id }, include });
    if (!s) throw new ApiError(404, 'Student not found');

    const [att, targets, subs, marks] = await Promise.all([
      prisma.attendance.findMany({ where: { studentId: s.id }, select: { status: true } }),
      prisma.homeworkTarget.count({ where: { studentId: s.id } }),
      prisma.homeworkSubmission.count({ where: { studentId: s.id } }),
      prisma.mark.findMany({ where: { studentId: s.id }, select: { percentage: true } }),
    ]);
    res.json({
      data: {
        ...shape(s),
        summary: {
          attendancePct: attendancePct(att),
          homeworkAssigned: targets,
          homeworkSubmitted: subs,
          avgMarks: marks.length ? round1(marks.reduce((t, m) => t + m.percentage, 0) / marks.length) : null,
        },
      },
    });
  })
);

router.post(
  '/',
  validate(createSchema),
  asyncHandler(async (req, res) => {
    const d = req.body;
    const clash = await prisma.user.findFirst({
      where: { OR: [{ username: d.username }, ...(d.email ? [{ email: d.email }] : [])] },
    });
    if (clash) throw new ApiError(409, 'That username or email is already in use');

    const student = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          username: d.username,
          email: blankToNull(d.email),
          passwordHash: await bcrypt.hash(d.password, 12),
          role: 'STUDENT',
          mustChangePassword: true,
        },
      });
      const created = await tx.student.create({
        data: {
          userId: user.id,
          fullName: d.fullName,
          admissionNumber: d.admissionNumber,
          dateOfBirth: d.dateOfBirth ? new Date(d.dateOfBirth) : null,
          gender: blankToNull(d.gender),
          standardId: d.standardId,
          schoolName: blankToNull(d.schoolName),
          guardianName: blankToNull(d.guardianName),
          guardianPhone: blankToNull(d.guardianPhone),
          address: blankToNull(d.address),
          admissionDate: d.admissionDate ? new Date(d.admissionDate) : new Date(),
          status: d.status,
          subjects: { create: d.subjectIds.map((subjectId) => ({ subjectId })) },
          ...(d.batchId ? { enrollments: { create: { batchId: d.batchId } } } : {}),
        },
      });
      await tx.auditLog.create({ data: { userId: req.user.id, action: 'CREATE', entity: 'Student', entityId: created.id } });
      return created;
    });
    res.status(201).json({ data: student });
  })
);

router.put(
  '/:id',
  validate(updateSchema),
  asyncHandler(async (req, res) => {
    const d = req.body;
    const updated = await prisma.$transaction(async (tx) => {
      const data = {};
      for (const k of ['fullName', 'admissionNumber', 'standardId', 'status']) if (d[k] !== undefined) data[k] = d[k];
      for (const k of ['schoolName', 'guardianName', 'guardianPhone', 'address', 'gender']) if (d[k] !== undefined) data[k] = blankToNull(d[k]);
      if (d.dateOfBirth !== undefined) data.dateOfBirth = d.dateOfBirth ? new Date(d.dateOfBirth) : null;
      if (d.admissionDate !== undefined) data.admissionDate = d.admissionDate ? new Date(d.admissionDate) : null;

      const s = await tx.student.update({ where: { id: req.params.id }, data });
      if (d.email !== undefined) await tx.user.update({ where: { id: s.userId }, data: { email: blankToNull(d.email) } });

      if (d.subjectIds) {
        await tx.studentSubject.deleteMany({ where: { studentId: s.id } });
        await tx.studentSubject.createMany({ data: d.subjectIds.map((subjectId) => ({ studentId: s.id, subjectId })) });
      }
      if (d.batchId !== undefined) {
        await tx.enrollment.updateMany({ where: { studentId: s.id, leftAt: null }, data: { leftAt: new Date() } });
        if (d.batchId) {
          await tx.enrollment.upsert({
            where: { studentId_batchId: { studentId: s.id, batchId: d.batchId } },
            update: { leftAt: null },
            create: { studentId: s.id, batchId: d.batchId },
          });
        }
      }
      await tx.auditLog.create({ data: { userId: req.user.id, action: 'UPDATE', entity: 'Student', entityId: s.id } });
      return s;
    });
    res.json({ data: updated });
  })
);

// Teacher sets a new temporary password; the student must change it at next login.
router.post(
  '/:id/reset-password',
  asyncHandler(async (req, res) => {
    const s = await prisma.student.findUnique({ where: { id: req.params.id } });
    if (!s) throw new ApiError(404, 'Student not found');
    const temp = crypto.randomBytes(5).toString('hex');
    await prisma.user.update({ where: { id: s.userId }, data: { passwordHash: await bcrypt.hash(temp, 12), mustChangePassword: true } });
    res.json({ temporaryPassword: temp });
  })
);

// Delete removes the student and their login permanently. Use ?soft=1 to deactivate instead.
router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const s = await prisma.student.findUnique({ where: { id: req.params.id } });
    if (!s) throw new ApiError(404, 'Student not found');
    if (req.query.soft) {
      await prisma.student.update({ where: { id: s.id }, data: { status: 'INACTIVE' } });
      return res.json({ message: 'Student deactivated' });
    }
    const [submissions, chatFiles] = await Promise.all([
      prisma.homeworkSubmission.findMany({ where: { studentId: s.id }, select: { fileUrl: true } }),
      prisma.chatMessage.findMany({ where: { senderUserId: s.userId, fileUrl: { not: null } }, select: { type: true, fileUrl: true } }),
    ]);
    // Cascades remove attendance, submissions and marks for this student.
    await prisma.$transaction([
      prisma.student.delete({ where: { id: s.id } }),
      prisma.user.delete({ where: { id: s.userId } }),
      prisma.auditLog.create({ data: { userId: req.user.id, action: 'DELETE', entity: 'Student', entityId: s.id, detail: { name: s.fullName } } }),
    ]);
    const { deleteRemote } = require('../services/storage');
    await Promise.all([
      ...(s.profileImageUrl?.startsWith('https://') ? [deleteRemote(s.profileImageUrl, 'image')] : []),
      ...submissions.map((x) => x.fileUrl).filter(Boolean).map((url) => deleteRemote(url)),
      ...chatFiles.map((f) => deleteRemote(f.fileUrl, f.type === 'IMAGE' ? 'image' : 'raw', true)),
    ].map((promise) => promise.catch((error) => console.error('Could not remove deleted student asset:', error.message))));
    res.json({ message: 'Student deleted' });
  })
);

module.exports = router;
