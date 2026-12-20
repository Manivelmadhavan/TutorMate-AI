const express = require('express');
const { z } = require('zod');
const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');
const { asyncHandler, validate } = require('../middleware/common');
const { authenticate, authorize } = require('../middleware/auth');
const { readPagination, paginate } = require('../utils/paginate');
const { leaderboardPage } = require('../utils/leaderboard');
const router = express.Router();
router.use(authenticate, authorize('TEACHER'));

router.get('/leaderboard', asyncHandler(async (req, res) => {
  const standardId = z.string().uuid().parse(req.query.standardId);
  const { page, pageSize } = readPagination(req.query);
  res.json(await leaderboardPage(prisma, standardId, page, pageSize));
}));

router.get('/rules', (req, res) => res.json({ data: require('../config/points') }));
const itemSchema = z.object({ slug: z.string().trim().min(2).regex(/^[a-z0-9-]+$/), name: z.string().trim().min(2), category: z.enum(['HAT','OUTFIT','SHOES']), price: z.number().int().min(0), color: z.string().regex(/^#[0-9a-fA-F]{6}$/), isActive: z.boolean().default(true) });
router.get('/items', asyncHandler(async (req, res) => res.json(await paginate({ prisma, model: 'avatarItem', orderBy: [{ category: 'asc' }, { price: 'asc' }], ...readPagination(req.query) }))));
router.post('/items', validate(itemSchema), asyncHandler(async (req, res) => res.status(201).json({ data: await prisma.avatarItem.create({ data: req.body }) })));
router.put('/items/:id', validate(itemSchema.partial()), asyncHandler(async (req, res) => res.json({ data: await prisma.avatarItem.update({ where: { id: req.params.id }, data: req.body }) })));
router.delete('/items/:id', asyncHandler(async (req, res) => { await prisma.avatarItem.update({ where: { id: req.params.id }, data: { isActive: false } }); res.json({ message: 'Item deactivated' }); }));

router.post('/students/:id/bonus', validate(z.object({ reason: z.string().trim().min(3).max(200), points: z.number().int().min(1).max(10000) })), asyncHandler(async (req, res) => {
  const s = await prisma.student.findUnique({ where: { id: req.params.id }, select: { id: true, standardId: true } });
  if (!s) throw new ApiError(404, 'Student not found');
  const event = await prisma.$transaction(async (tx) => {
    const row = await tx.pointEvent.create({ data: { studentId: s.id, standardId: s.standardId, source: 'BONUS', sourceId: require('crypto').randomUUID(), points: req.body.points } });
    await tx.auditLog.create({ data: { userId: req.user.id, action: 'BONUS', entity: 'Student', entityId: s.id, detail: { reason: req.body.reason, points: req.body.points } } });
    return row;
  });
  res.status(201).json({ data: { ...event, reason: req.body.reason } });
}));
module.exports = router;
