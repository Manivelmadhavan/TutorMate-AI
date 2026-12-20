const express = require('express');
const { z } = require('zod');
const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');
const { asyncHandler, validate } = require('../middleware/common');
const { authenticate, authorize } = require('../middleware/auth');
const { attendancePct, monthRange, toCsv } = require('../utils/logic');
const { studentsForSessionWhere } = require('../utils/scope');
const { attendancePoints, setEvent } = require('../utils/points');
const { readPagination, paginate } = require('../utils/paginate');

const router = express.Router();
router.use(authenticate, authorize('TEACHER'));

const saveSchema = z.object({
  records: z
    .array(z.object({ studentId: z.string().uuid(), status: z.enum(['PRESENT', 'ABSENT', 'LATE']) }))
    .min(1, 'Mark at least one student'),
});

const monthSchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Use YYYY-MM');

router.get(
  '/session/:sessionId',
  asyncHandler(async (req, res) => {
    const session = await prisma.classSession.findUnique({
      where: { id: req.params.sessionId },
      include: { standard: true, subject: { select: { name: true } }, batch: { select: { name: true } } },
    });
    if (!session) throw new ApiError(404, 'Class not found');
    const { page, pageSize } = readPagination(req.query);
    const roster = await paginate({ prisma, model: 'student', where: studentsForSessionWhere(session), select: { id: true, fullName: true, admissionNumber: true }, orderBy: [{ fullName: 'asc' }], page, pageSize });
    const existing = await prisma.attendance.findMany({ where: { sessionId: session.id, studentId: { in: roster.data.map((s) => s.id) } } });
    const byStudent = new Map(existing.map((a) => [a.studentId, a.status]));
    res.json({
      session,
      roster: roster.data.map((s) => ({ studentId: s.id, fullName: s.fullName, admissionNumber: s.admissionNumber, status: byStudent.get(s.id) || null })),
      meta: roster.meta,
    });
  })
);

// Idempotent: one row per (class, student). Saving again edits past records.
router.put(
  '/session/:sessionId',
  validate(saveSchema),
  asyncHandler(async (req, res) => {
    const session = await prisma.classSession.findUnique({ where: { id: req.params.sessionId } });
    if (!session) throw new ApiError(404, 'Class not found');
    if (session.status === 'CANCELLED') throw new ApiError(400, 'This class was cancelled');

    const allowed = new Set((await prisma.student.findMany({ where: studentsForSessionWhere(session), select: { id: true } })).map((s) => s.id));
    const bad = req.body.records.find((r) => !allowed.has(r.studentId));
    if (bad) throw new ApiError(400, 'A student in the list does not belong to this class');

    await prisma.$transaction(async (tx) => {
      for (const r of req.body.records) {
        const attendance = await tx.attendance.upsert({
          where: { sessionId_studentId: { sessionId: session.id, studentId: r.studentId } },
          update: { status: r.status },
          create: { sessionId: session.id, studentId: r.studentId, status: r.status },
        });
        await setEvent(tx, { studentId: r.studentId, standardId: session.standardId, source: 'ATTENDANCE', sourceId: attendance.id, points: attendancePoints(r.status) });
      }
      await tx.classSession.update({ where: { id: session.id }, data: { status: 'COMPLETED' } });
    });
    res.json({ message: 'Attendance saved', count: req.body.records.length });
  })
);

const buildSummary = async (month, standardId, paging) => {
  const { from, to } = monthRange(month);
  const where = { status: 'ACTIVE', ...(standardId ? { standardId } : {}) };
  const { page, pageSize } = paging || { page: 1, pageSize: 50 };
  const studentsPage = await paginate({ prisma, model: 'student', where, select: { id: true, fullName: true, admissionNumber: true, standard: { select: { grade: true, name: true } } }, orderBy: [{ standard: { grade: 'asc' } }, { fullName: 'asc' }], page, pageSize });
  const students = studentsPage.data;
  const records = await prisma.attendance.findMany({
    where: { session: { classDate: { gte: from, lt: to } }, studentId: { in: students.map((s) => s.id) } },
    select: { studentId: true, status: true },
  });
  const data = students.map((s) => {
    const mine = records.filter((r) => r.studentId === s.id);
    const count = (st) => mine.filter((r) => r.status === st).length;
    return {
      studentId: s.id, fullName: s.fullName, admissionNumber: s.admissionNumber, standard: s.standard.name,
      present: count('PRESENT'), late: count('LATE'), absent: count('ABSENT'), total: mine.length, percentage: attendancePct(mine),
    };
  });
  return { ...studentsPage, data };
};

router.get(
  '/summary',
  asyncHandler(async (req, res) => {
    const month = monthSchema.parse(req.query.month);
    const pagination = readPagination(req.query);
    res.json(await buildSummary(month, req.query.standardId ? String(req.query.standardId) : undefined, pagination));
  })
);

router.get(
  '/export',
  asyncHandler(async (req, res) => {
    const month = monthSchema.parse(req.query.month);
    const count = await prisma.student.count({ where: { status: 'ACTIVE', ...(req.query.standardId ? { standardId: String(req.query.standardId) } : {}) } });
    const rows = (await buildSummary(month, req.query.standardId ? String(req.query.standardId) : undefined, { page: 1, pageSize: Math.max(1, count) })).data;
    const csv = toCsv(
      ['Admission No', 'Student', 'Standard', 'Present', 'Late', 'Absent', 'Classes marked', 'Attendance %'],
      rows.map((r) => [r.admissionNumber, r.fullName, r.standard, r.present, r.late, r.absent, r.total, r.percentage ?? ''])
    );
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="attendance-${month}.csv"`);
    res.send(csv);
  })
);

module.exports = router;
