const express = require('express');
const { z } = require('zod');
const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');
const { asyncHandler, validate } = require('../middleware/common');
const { authenticate, authorize } = require('../middleware/auth');
const { overlaps, dateOnly, toMinutes } = require('../utils/logic');
const { readPagination, paginate } = require('../utils/paginate');

const router = express.Router();
router.use(authenticate, authorize('TEACHER'));

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use HH:MM (24-hour)');
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Pick a date');

const sessionSchema = z.object({
  standardId: z.string().uuid('Select a standard'),
  subjectId: z.string().uuid('Select a subject'),
  batchId: z.string().uuid().optional().nullable().or(z.literal('')),
  classDate: day,
  startTime: time,
  endTime: time,
  location: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
  status: z.enum(['SCHEDULED', 'COMPLETED', 'CANCELLED']).optional(),
  repeatWeeks: z.number().int().min(0).max(26).optional(),
});

const include = {
  standard: { select: { id: true, grade: true, name: true } },
  subject: { select: { id: true, name: true } },
  batch: { select: { id: true, name: true } },
};

// One teacher teaches everything, so any two active classes on the same date must not overlap.
const findConflicts = (date, startTime, endTime, excludeId) =>
  prisma.classSession
    .findMany({
      where: { classDate: date, status: { not: 'CANCELLED' }, ...(excludeId ? { id: { not: excludeId } } : {}) },
      include,
    })
    .then((rows) => rows.filter((r) => overlaps(startTime, endTime, r.startTime, r.endTime)));

const checkRefs = async (d) => {
  const [subject, batch] = await Promise.all([
    prisma.subject.findUnique({ where: { id: d.subjectId } }),
    d.batchId ? prisma.batch.findUnique({ where: { id: d.batchId } }) : null,
  ]);
  if (!subject || subject.standardId !== d.standardId) throw new ApiError(400, 'That subject is not taught in the selected standard');
  if (d.batchId && (!batch || batch.standardId !== d.standardId)) throw new ApiError(400, 'That batch does not belong to the selected standard');
  if (toMinutes(d.endTime) <= toMinutes(d.startTime)) throw new ApiError(400, 'End time must be after start time');
};

const conflictError = (conflicts) =>
  new ApiError(
    409,
    `Time clash with ${conflicts.map((c) => `${c.subject.name} (${c.standard.name}) ${c.startTime}-${c.endTime}`).join(', ')}`,
    conflicts.map((c) => ({ id: c.id, subject: c.subject.name, startTime: c.startTime, endTime: c.endTime }))
  );

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { page, pageSize } = readPagination(req.query);
    const { from, to, standardId, subjectId, batchId } = req.query;
    const where = {};
    if (from || to) where.classDate = { ...(from ? { gte: dateOnly(String(from)) } : {}), ...(to ? { lte: dateOnly(String(to)) } : {}) };
    if (standardId) where.standardId = String(standardId);
    if (subjectId) where.subjectId = String(subjectId);
    if (batchId) where.batchId = String(batchId);
    const result = await paginate({ prisma, model: 'classSession', where, page, pageSize,
      include: { ...include, _count: { select: { attendance: true } } },
      orderBy: [{ classDate: 'asc' }, { startTime: 'asc' }],
    });
    res.json(result);
  })
);

router.post(
  '/',
  validate(sessionSchema),
  asyncHandler(async (req, res) => {
    const d = { ...req.body, batchId: req.body.batchId || null };
    await checkRefs(d);

    const dates = [];
    const first = dateOnly(d.classDate);
    for (let i = 0; i <= (d.repeatWeeks || 0); i++) dates.push(new Date(first.getTime() + i * 7 * 86400000));

    for (const date of dates) {
      const conflicts = await findConflicts(date, d.startTime, d.endTime);
      if (conflicts.length) throw conflictError(conflicts);
    }
    const created = await prisma.$transaction(
      dates.map((date) =>
        prisma.classSession.create({
          data: {
            standardId: d.standardId, subjectId: d.subjectId, batchId: d.batchId, classDate: date,
            startTime: d.startTime, endTime: d.endTime, location: d.location || null, notes: d.notes || null,
          },
          include,
        })
      )
    );
    res.status(201).json({ data: created, count: created.length });
  })
);

router.put(
  '/:id',
  validate(sessionSchema.omit({ repeatWeeks: true })),
  asyncHandler(async (req, res) => {
    const d = { ...req.body, batchId: req.body.batchId || null };
    await checkRefs(d);
    const date = dateOnly(d.classDate);
    if (d.status !== 'CANCELLED') {
      const conflicts = await findConflicts(date, d.startTime, d.endTime, req.params.id);
      if (conflicts.length) throw conflictError(conflicts);
    }
    const data = await prisma.classSession.update({
      where: { id: req.params.id },
      data: {
        standardId: d.standardId, subjectId: d.subjectId, batchId: d.batchId, classDate: date,
        startTime: d.startTime, endTime: d.endTime, location: d.location || null, notes: d.notes || null,
        ...(d.status ? { status: d.status } : {}),
      },
      include,
    });
    res.json({ data });
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    await prisma.classSession.delete({ where: { id: req.params.id } });
    res.json({ message: 'Class deleted' });
  })
);

module.exports = router;
