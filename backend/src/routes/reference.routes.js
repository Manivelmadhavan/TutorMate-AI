const express = require('express');
const { z } = require('zod');
const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');
const { asyncHandler, validate } = require('../middleware/common');
const { authenticate, authorize } = require('../middleware/auth');
const upload = require('../middleware/upload');
const { uploadBuffer } = require('../services/storage');
const { readPagination, paginate } = require('../utils/paginate');

const router = express.Router();
router.use(authenticate);

// Any logged-in user may upload (teacher attachments, student homework files).
router.post('/uploads', upload.single('file'), asyncHandler(async (req, res) => {
  if (!req.file) throw new ApiError(400, 'No file received');
  const stored = req.file.buffer ? await uploadBuffer(req.file.buffer) : null;
  res.status(201).json({ url: stored?.secure_url || `/uploads/${req.file.filename}`, name: req.file.originalname });
}));

router.get(
  '/standards',
  asyncHandler(async (req, res) => {
    const { page, pageSize } = readPagination(req.query);
    res.json(await paginate({ prisma, model: 'standard', orderBy: [{ grade: 'asc' }], page, pageSize }));
  })
);

// ---- Teacher-only: subjects and batches ----
const teacher = authorize('TEACHER');

router.get(
  '/subjects',
  teacher,
  asyncHandler(async (req, res) => {
    const { page, pageSize } = readPagination(req.query);
    const where = { isActive: true };
    if (req.query.standardId) where.standardId = String(req.query.standardId);
    res.json(await paginate({ prisma, model: 'subject', where, page, pageSize,
        include: { standard: { select: { grade: true, name: true } } },
        orderBy: [{ standard: { grade: 'asc' } }, { name: 'asc' }],
      }));
  })
);

const subjectSchema = z.object({ name: z.string().trim().min(2, 'Subject name is required'), standardId: z.string().uuid('Select a standard') });

router.post(
  '/subjects',
  teacher,
  validate(subjectSchema),
  asyncHandler(async (req, res) => {
    const existing = await prisma.subject.findUnique({ where: { standardId_name: { standardId: req.body.standardId, name: req.body.name } } });
    const data = existing
      ? await prisma.subject.update({ where: { id: existing.id }, data: { isActive: true } })
      : await prisma.subject.create({ data: req.body });
    res.status(201).json({ data });
  })
);

router.put(
  '/subjects/:id',
  teacher,
  validate(subjectSchema.pick({ name: true })),
  asyncHandler(async (req, res) => {
    res.json({ data: await prisma.subject.update({ where: { id: req.params.id }, data: { name: req.body.name } }) });
  })
);

router.delete(
  '/subjects/:id',
  teacher,
  asyncHandler(async (req, res) => {
    // Soft delete keeps historical classes, homework and marks intact.
    await prisma.subject.update({ where: { id: req.params.id }, data: { isActive: false } });
    res.json({ message: 'Subject removed' });
  })
);

router.get(
  '/batches',
  teacher,
  asyncHandler(async (req, res) => {
    const { page, pageSize } = readPagination(req.query);
    const where = { isActive: true };
    if (req.query.standardId) where.standardId = String(req.query.standardId);
    res.json(await paginate({ prisma, model: 'batch', where, page, pageSize,
        include: { standard: { select: { grade: true, name: true } }, _count: { select: { enrollments: { where: { leftAt: null } } } } },
        orderBy: [{ standard: { grade: 'asc' } }, { name: 'asc' }],
      }));
  })
);

const batchSchema = z.object({ name: z.string().trim().min(2, 'Batch name is required'), standardId: z.string().uuid('Select a standard') });

router.post(
  '/batches',
  teacher,
  validate(batchSchema),
  asyncHandler(async (req, res) => {
    const existing = await prisma.batch.findUnique({ where: { name_standardId: { name: req.body.name, standardId: req.body.standardId } } });
    const data = existing
      ? await prisma.batch.update({ where: { id: existing.id }, data: { isActive: true } })
      : await prisma.batch.create({ data: req.body });
    res.status(201).json({ data });
  })
);

router.delete(
  '/batches/:id',
  teacher,
  asyncHandler(async (req, res) => {
    await prisma.batch.update({ where: { id: req.params.id }, data: { isActive: false } });
    res.json({ message: 'Batch removed' });
  })
);

module.exports = router;
