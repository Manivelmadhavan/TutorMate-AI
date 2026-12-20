const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { z } = require('zod');
const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');
const { asyncHandler, validate } = require('../middleware/common');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

const loginSchema = z.object({
  identifier: z.string().trim().min(1, 'Enter your email or username'),
  password: z.string().min(1, 'Enter your password'),
  remember: z.boolean().optional(),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Enter your current password'),
  newPassword: z.string().min(8, 'New password must be at least 8 characters'),
});

const publicUser = (u) => ({
  id: u.id,
  username: u.username,
  email: u.email,
  role: u.role,
  name: u.teacher?.fullName || u.student?.fullName || u.username,
  studentId: u.student?.id || null,
  mustChangePassword: u.mustChangePassword,
});

// The role is never sent by the client. It comes from the account after the password is verified.
router.post(
  '/login',
  validate(loginSchema),
  asyncHandler(async (req, res) => {
    const { identifier, password, remember } = req.body;
    const key = identifier.toLowerCase();
    const user = await prisma.user.findFirst({
      where: { OR: [{ username: key }, { email: key }] },
      include: { teacher: true, student: true },
    });
    const ok = user && user.isActive && (await bcrypt.compare(password, user.passwordHash));
    if (!ok) throw new ApiError(401, 'Incorrect email/username or password');
    if (user.student && user.student.status === 'INACTIVE') throw new ApiError(403, 'This account has been deactivated. Please contact your teacher.');

    await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
    const token = jwt.sign({ sub: user.id, role: user.role }, process.env.JWT_SECRET, { expiresIn: remember ? '30d' : '1d' });
    res.json({ token, user: publicUser(user) });
  })
);

router.get('/me', authenticate, (req, res) => res.json({ user: publicUser(req.user) }));

router.post(
  '/change-password',
  authenticate,
  validate(changePasswordSchema),
  asyncHandler(async (req, res) => {
    const { currentPassword, newPassword } = req.body;
    if (!(await bcrypt.compare(currentPassword, req.user.passwordHash))) throw new ApiError(400, 'Current password is incorrect');
    if (currentPassword === newPassword) throw new ApiError(400, 'Choose a password different from the current one');
    await prisma.user.update({
      where: { id: req.user.id },
      data: { passwordHash: await bcrypt.hash(newPassword, 12), mustChangePassword: false },
    });
    res.json({ message: 'Password updated' });
  })
);

const profileSchema = z.object({
  fullName: z.string().trim().min(2, 'Enter your name').max(80),
  phone: z.string().trim().regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit mobile number').optional().nullable().or(z.literal('')),
});

// Teacher profile. (Students cannot edit their own details; the teacher manages those.)
router.put(
  '/profile',
  authenticate,
  validate(profileSchema),
  asyncHandler(async (req, res) => {
    if (req.user.role !== 'TEACHER') throw new ApiError(403, 'Your teacher manages your details');
    const t = await prisma.teacher.update({ where: { userId: req.user.id }, data: { fullName: req.body.fullName, phone: req.body.phone || null } });
    res.json({ data: t });
  })
);

module.exports = router;
