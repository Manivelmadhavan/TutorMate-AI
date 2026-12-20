const express = require('express');
const { z } = require('zod');
const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');
const { asyncHandler, validate } = require('../middleware/common');
const { authenticate, authorize } = require('../middleware/auth');
const { readPagination } = require('../utils/paginate');
const { leaderboardPage } = require('../utils/leaderboard');
const router = express.Router();
router.use(authenticate, authorize('STUDENT'));
router.use((req, res, next) => { if (!req.user.student) return next(new ApiError(403, 'No student profile is linked to this account')); req.student = req.user.student; next(); });

const getTotals = async (db, studentId) => db.pointEvent.groupBy({ by: ['source'], where: { studentId }, _sum: { points: true } });
const summaryFor = async (db, studentId, standardId) => {
  const grouped = await getTotals(db, studentId);
  const get = (source) => grouped.find((e) => e.source === source)?._sum.points || 0;
  const earned = grouped.filter((e) => e.source !== 'PURCHASE').reduce((n, e) => n + Math.max(0, e._sum.points || 0), 0);
  const spent = Math.abs(Math.min(0, get('PURCHASE')));
  const all = await db.pointEvent.groupBy({ by: ['studentId'], where: { standardId, points: { gt: 0 }, source: { not: 'PURCHASE' } }, _sum: { points: true } });
  const sorted = all.map((e) => e._sum.points || 0).sort((a, b) => b - a);
  const rank = sorted.filter((n) => n > earned).length + 1;
  return { earned, spent, spendable: Math.max(0, earned - spent), rank, breakdown: { attendance: Math.max(0, get('ATTENDANCE')), homework: Math.max(0, get('HOMEWORK')), tests: Math.max(0, get('TEST')), bonus: Math.max(0, get('BONUS')) } };
};

router.get('/summary', asyncHandler(async (req, res) => res.json({ data: await summaryFor(prisma, req.student.id, req.student.standardId) })));
router.get('/leaderboard', asyncHandler(async (req, res) => {
  const { page, pageSize } = readPagination(req.query);
  const result = await leaderboardPage(prisma, req.student.standardId, page, pageSize);
  const data = result.data.map((s) => ({ ...s, isYou: s.id === req.student.id }));
  res.json({ ...result, data, podium: data.filter((s) => s.rank <= 3), you: data.find((s) => s.isYou) || null });
}));
router.get('/shop', asyncHandler(async (req, res) => {
  const [items, owned, avatar, summary] = await Promise.all([
    prisma.avatarItem.findMany({ where: { isActive: true }, orderBy: [{ category: 'asc' }, { price: 'asc' }] }),
    prisma.studentItem.findMany({ where: { studentId: req.student.id }, select: { itemId: true } }),
    prisma.studentAvatar.findUnique({ where: { studentId: req.student.id } }), summaryFor(prisma, req.student.id, req.student.standardId),
  ]);
  const ownedIds = new Set(owned.map((o) => o.itemId));
  res.json({ data: items.map((item) => ({ ...item, owned: ownedIds.has(item.id), equipped: [avatar?.equippedHatId, avatar?.equippedOutfitId, avatar?.equippedShoesId].includes(item.id), affordable: item.price <= summary.spendable })), summary, avatar });
}));
router.post('/shop/:itemId/buy', asyncHandler(async (req, res) => {
  const item = await prisma.avatarItem.findFirst({ where: { id: req.params.itemId, isActive: true } });
  if (!item) throw new ApiError(404, 'Shop item not found');
  try {
    const data = await prisma.$transaction(async (tx) => {
      const owned = await tx.studentItem.findUnique({ where: { studentId_itemId: { studentId: req.student.id, itemId: item.id } } });
      if (owned) throw new ApiError(409, 'You already own this item');
      const summary = await summaryFor(tx, req.student.id, req.student.standardId);
      if (summary.spendable < item.price) throw new ApiError(400, 'Not enough points for this item');
      const purchase = await tx.studentItem.create({ data: { studentId: req.student.id, itemId: item.id } });
      await tx.pointEvent.create({ data: { studentId: req.student.id, standardId: req.student.standardId, source: 'PURCHASE', sourceId: purchase.id, points: -item.price } });
      return purchase;
    }, { isolationLevel: 'Serializable' });
    res.status(201).json({ data });
  } catch (e) { if (e.code === 'P2034' || e.code === 'P2002') throw new ApiError(409, 'Purchase could not be completed; refresh the shop and try again'); throw e; }
}));
router.put('/avatar', validate(z.object({ nickname: z.string().trim().min(1).max(30).optional(), hatId: z.string().uuid().nullable().optional(), outfitId: z.string().uuid().nullable().optional(), shoesId: z.string().uuid().nullable().optional() })), asyncHandler(async (req, res) => {
  const d = req.body;
  for (const [key, category] of [['hatId','HAT'],['outfitId','OUTFIT'],['shoesId','SHOES']]) if (d[key]) {
    const owned = await prisma.studentItem.findFirst({ where: { studentId: req.student.id, itemId: d[key], item: { category } } });
    if (!owned) throw new ApiError(400, 'You can only equip an owned item in the matching slot');
  }
  const data = await prisma.studentAvatar.upsert({ where: { studentId: req.student.id }, create: { studentId: req.student.id, nickname: d.nickname || 'Learner', ...(d.hatId !== undefined ? { equippedHatId: d.hatId } : {}), ...(d.outfitId !== undefined ? { equippedOutfitId: d.outfitId } : {}), ...(d.shoesId !== undefined ? { equippedShoesId: d.shoesId } : {}) }, update: { ...(d.nickname !== undefined ? { nickname: d.nickname } : {}), ...(d.hatId !== undefined ? { equippedHatId: d.hatId } : {}), ...(d.outfitId !== undefined ? { equippedOutfitId: d.outfitId } : {}), ...(d.shoesId !== undefined ? { equippedShoesId: d.shoesId } : {}) } });
  res.json({ data });
}));
module.exports = router;
