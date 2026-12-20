const express = require('express');
const { z } = require('zod');
const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');
const { asyncHandler, validate } = require('../middleware/common');
const { authenticate, authorize } = require('../middleware/auth');
const { gradeFor, round1, withRanks, dateOnly } = require('../utils/logic');
const { testPoints, setEvent } = require('../utils/points');
const { readPagination, paginate } = require('../utils/paginate');

const router = express.Router();
router.use(authenticate, authorize('TEACHER'));

const examSchema = z
  .object({
    title: z.string().trim().min(2, 'Test title is required'),
    standardId: z.string().uuid('Select a standard'),
    subjectId: z.string().uuid('Select a subject'),
    examDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Pick a date'),
    maxMarks: z.number().int().min(1, 'Total marks must be at least 1').max(1000),
    passMarks: z.number().int().min(0).optional(),
    notes: z.string().optional().nullable(),
  })
  .refine((d) => d.passMarks == null || d.passMarks <= d.maxMarks, { message: 'Pass marks cannot exceed total marks', path: ['passMarks'] });

const marksSchema = z.object({
  entries: z
    .array(z.object({ studentId: z.string().uuid(), marksObtained: z.number().min(0), remarks: z.string().max(300).optional().nullable() }))
    .min(1, 'Enter marks for at least one student'),
});

const checkSubject = async (subjectId, standardId) => {
  const s = await prisma.subject.findUnique({ where: { id: subjectId } });
  if (!s || s.standardId !== standardId) throw new ApiError(400, 'That subject is not taught in the selected standard');
};

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { page, pageSize } = readPagination(req.query);
    const where = {};
    if (req.query.standardId) where.standardId = String(req.query.standardId);
    if (req.query.subjectId) where.subjectId = String(req.query.subjectId);
    const result = await paginate({
      prisma, model: 'exam', where, page, pageSize, orderBy: [{ examDate: 'desc' }],
        include: {
          standard: { select: { name: true } },
          subject: { select: { name: true } },
          marks: { select: { percentage: true } },
        },
      });
    res.json({
      ...result,
      data: result.data.map(({ marks, ...e }) => ({
        ...e,
        marksEntered: marks.length,
        average: marks.length ? round1(marks.reduce((t, m) => t + m.percentage, 0) / marks.length) : null,
      })),
    });
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const { page, pageSize } = readPagination(req.query);
    const exam = await prisma.exam.findUnique({
      where: { id: req.params.id },
      include: { standard: { select: { id: true, name: true } }, subject: { select: { id: true, name: true } }, marks: true },
    });
    if (!exam) throw new ApiError(404, 'Test not found');

    const studentPage = await paginate({ prisma, model: 'student',
      where: { OR: [{ standardId: exam.standardId, status: 'ACTIVE' }, { id: { in: exam.marks.map((m) => m.studentId) } }] },
      select: { id: true, fullName: true, admissionNumber: true },
      orderBy: [{ fullName: 'asc' }], page, pageSize,
    });
    const byStudent = new Map(exam.marks.map((m) => [m.studentId, m]));
    const entered = withRanks(exam.marks.map((m) => ({ studentId: m.studentId, marksObtained: m.marksObtained })));
    const rankOf = new Map(entered.map((e) => [e.studentId, e.rank]));

    const rows = studentPage.data.map((s) => {
      const m = byStudent.get(s.id);
      return {
        studentId: s.id, fullName: s.fullName, admissionNumber: s.admissionNumber,
        marksObtained: m ? m.marksObtained : null, percentage: m ? round1(m.percentage) : null,
        grade: m?.grade || null, remarks: m?.remarks || null, rank: m ? rankOf.get(s.id) : null,
        passed: m ? m.marksObtained >= exam.passMarks : null,
      };
    });

    const pcts = exam.marks.map((m) => m.percentage);
    const grades = {};
    exam.marks.forEach((m) => { grades[m.grade] = (grades[m.grade] || 0) + 1; });
    const { marks, ...rest } = exam;
    res.json({
      data: {
        ...rest,
        rows,
        stats: {
          entered: pcts.length,
          average: pcts.length ? round1(pcts.reduce((a, b) => a + b, 0) / pcts.length) : null,
          highest: pcts.length ? round1(Math.max(...pcts)) : null,
          lowest: pcts.length ? round1(Math.min(...pcts)) : null,
          passed: exam.marks.filter((m) => m.marksObtained >= exam.passMarks).length,
          gradeDistribution: Object.entries(grades).map(([grade, count]) => ({ grade, count })),
        },
        meta: studentPage.meta,
      },
    });
  })
);

router.post(
  '/',
  validate(examSchema),
  asyncHandler(async (req, res) => {
    const d = req.body;
    await checkSubject(d.subjectId, d.standardId);
    const data = await prisma.exam.create({
      data: {
        title: d.title, standardId: d.standardId, subjectId: d.subjectId, examDate: dateOnly(d.examDate),
        maxMarks: d.maxMarks, passMarks: d.passMarks ?? Math.ceil(d.maxMarks * 0.35), notes: d.notes || null,
      },
    });
    res.status(201).json({ data });
  })
);

router.put(
  '/:id',
  validate(examSchema),
  asyncHandler(async (req, res) => {
    const d = req.body;
    await checkSubject(d.subjectId, d.standardId);
    const existing = await prisma.exam.findUnique({ where: { id: req.params.id }, include: { _count: { select: { marks: true } } } });
    if (!existing) throw new ApiError(404, 'Test not found');

    const maxChanged = existing.maxMarks !== d.maxMarks;
    const data = await prisma.$transaction(async (tx) => {
      const updated = await tx.exam.update({
        where: { id: existing.id },
        data: {
          title: d.title, standardId: d.standardId, subjectId: d.subjectId, examDate: dateOnly(d.examDate),
          maxMarks: d.maxMarks, passMarks: d.passMarks ?? Math.ceil(d.maxMarks * 0.35), notes: d.notes || null,
        },
      });
      if (maxChanged) {
        // Total marks changed: recompute every stored percentage and grade so nothing goes stale.
        const marks = await tx.mark.findMany({ where: { examId: existing.id } });
        for (const m of marks) {
          if (m.marksObtained > d.maxMarks) throw new ApiError(400, `A student already has ${m.marksObtained} marks, which is more than the new total`);
          const pct = (m.marksObtained / d.maxMarks) * 100;
          await tx.mark.update({ where: { id: m.id }, data: { percentage: pct, grade: gradeFor(pct) } });
          await setEvent(tx, { studentId: m.studentId, standardId: updated.standardId, source: 'TEST', sourceId: m.id, points: testPoints(pct) });
        }
      }
      return updated;
    });
    res.json({ data });
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    await prisma.$transaction(async (tx) => {
      const marks = await tx.mark.findMany({ where: { examId: req.params.id }, select: { id: true } });
      await tx.pointEvent.deleteMany({ where: { source: 'TEST', sourceId: { in: marks.map((m) => m.id) } } });
      await tx.exam.delete({ where: { id: req.params.id } });
    });
    res.json({ message: 'Test deleted' });
  })
);

router.put(
  '/:id/marks',
  validate(marksSchema),
  asyncHandler(async (req, res) => {
    const exam = await prisma.exam.findUnique({ where: { id: req.params.id } });
    if (!exam) throw new ApiError(404, 'Test not found');

    const eligible = new Set((await prisma.student.findMany({ where: { standardId: exam.standardId }, select: { id: true } })).map((s) => s.id));
    for (const e of req.body.entries) {
      if (!eligible.has(e.studentId)) throw new ApiError(400, 'A student in the list is not in this test\'s standard');
      if (e.marksObtained > exam.maxMarks) throw new ApiError(400, `Marks cannot exceed ${exam.maxMarks}`);
    }
    await prisma.$transaction(async (tx) => {
      for (const e of req.body.entries) {
        const pct = (e.marksObtained / exam.maxMarks) * 100;
        const fields = { marksObtained: e.marksObtained, percentage: pct, grade: gradeFor(pct), remarks: e.remarks || null };
        const mark = await tx.mark.upsert({
          where: { examId_studentId: { examId: exam.id, studentId: e.studentId } },
          update: fields,
          create: { examId: exam.id, studentId: e.studentId, ...fields },
        });
        await setEvent(tx, { studentId: e.studentId, standardId: exam.standardId, source: 'TEST', sourceId: mark.id, points: testPoints(pct) });
      }
    });
    res.json({ message: 'Marks saved', count: req.body.entries.length });
  })
);

module.exports = router;
