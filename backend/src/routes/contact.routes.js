const express = require('express');
const { z } = require('zod');
const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');
const { asyncHandler, validate } = require('../middleware/common');
const { authenticate, authorize } = require('../middleware/auth');
const { readPagination, paginate } = require('../utils/paginate');

const router = express.Router();

const schema = z.object({
  name: z.string().trim().min(2, 'Please enter your name').max(80),
  email: z.string().trim().email('Enter a valid email address').max(120),
  message: z.string().trim().min(10, 'Please write at least 10 characters').max(2000),
});

// Tiny in-memory limiter for the public form: 5 messages per hour per IP.
const hits = new Map();
const limit = (req, res, next) => {
  const now = Date.now();
  const recent = (hits.get(req.ip) || []).filter((t) => now - t < 3600000);
  if (recent.length >= 5) return next(new ApiError(429, 'Too many messages. Please try again later.'));
  hits.set(req.ip, [...recent, now]);
  next();
};

router.post(
  '/',
  limit,
  validate(schema),
  asyncHandler(async (req, res) => {
    await prisma.contactMessage.create({ data: req.body });
    res.status(201).json({ message: 'Thanks! Your message has been sent.' });
  })
);

router.get(
  '/',
  authenticate,
  authorize('TEACHER'),
  asyncHandler(async (req, res) => {
    const { page, pageSize } = readPagination(req.query);
    res.json(await paginate({ prisma, model: 'contactMessage', orderBy: [{ createdAt: 'desc' }], page, pageSize }));
  })
);

router.delete(
  '/:id',
  authenticate,
  authorize('TEACHER'),
  asyncHandler(async (req, res) => {
    await prisma.contactMessage.delete({ where: { id: req.params.id } });
    res.json({ message: 'Deleted' });
  })
);

module.exports = router;
