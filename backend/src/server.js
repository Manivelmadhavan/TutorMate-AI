require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const compression = require('compression');
const rateLimit = require('express-rate-limit');
const path = require('path');
const http = require('http');
const jwt = require('jsonwebtoken');
const { Server } = require('socket.io');
const prisma = require('./config/prisma');
const { cloudinaryReady } = require('./services/storage');
const { canAccessGroup } = require('./routes/chat.routes');

const { errorHandler, notFound } = require('./middleware/common');

if (!process.env.DATABASE_URL) {
  console.error('DATABASE_URL is not set. Configure the PostgreSQL connection before starting the API.');
  process.exit(1);
}
if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  console.error('JWT_SECRET must be set and contain at least 32 characters.');
  process.exit(1);
}
if ((process.env.NODE_ENV === 'production' || process.env.UPLOAD_STORAGE === 'cloudinary') && !cloudinaryReady()) {
  console.error('Cloudinary storage requires CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET.');
  process.exit(1);
}

const app = express();
app.set('trust proxy', 1);

const allowedOrigins = new Set((process.env.CLIENT_URL || '').split(',').map((x) => x.trim().replace(/\/$/, '')).filter(Boolean));
if (process.env.NODE_ENV !== 'production') allowedOrigins.add('http://localhost:5173');
const allowOrigin = (origin, callback) => callback(null, !origin || allowedOrigins.has(origin.replace(/\/$/, '')));

app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(compression());
app.use(cors({ origin: allowOrigin, credentials: true }));
app.use(express.json({ limit: '1mb' }));
if (process.env.NODE_ENV !== 'test') app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));
app.use('/uploads', express.static(path.join(process.cwd(), process.env.UPLOAD_DIR || 'uploads')));

app.get('/api/health', (req, res) => res.json({ status: 'ok' }));
app.get('/api/health/db', async (req, res) => {
  try { await prisma.$queryRaw`SELECT 1`; res.json({ status: 'ok', database: 'connected' }); }
  catch (error) { console.error('Database health check failed:', error.code || error.name); res.status(503).json({ status: 'error', database: 'unavailable' }); }
});

// Teacher-only modules enforce authorize('TEACHER') inside each router.
// /api/me/* is student-only and derives the student from the token, never from the URL.
app.use('/api/auth/login', rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: 'draft-7', legacyHeaders: false, message: { message: 'Too many login attempts. Try again in 15 minutes.' } }));
app.use('/api/auth', require('./routes/auth.routes'));
app.use('/api/contact', require('./routes/contact.routes'));
app.use('/api', require('./routes/reference.routes'));
app.use('/api/students', require('./routes/students.routes'));
app.use('/api/schedule', require('./routes/schedule.routes'));
app.use('/api/attendance', require('./routes/attendance.routes'));
app.use('/api/homework', require('./routes/homework.routes'));
app.use('/api/exams', require('./routes/exams.routes'));
app.use('/api/reports', require('./routes/reports.routes'));
app.use('/api/dashboard', require('./routes/dashboard.routes'));
app.use('/api/me', require('./routes/me.routes'));
app.use('/api/me/game', require('./routes/meGame.routes'));
app.use('/api/game', require('./routes/game.routes'));
app.use('/api/chat', require('./routes/chat.routes').router);

app.use(notFound);
app.use(errorHandler);

const server = http.createServer(app);
const io = new Server(server, { cors: { origin: allowOrigin, credentials: true } });
app.set('io', io);
io.use(async (socket, next) => {
  try {
    const token = socket.handshake.auth?.token;
    if (!token) return next(new Error('Authentication required'));
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const user = await prisma.user.findUnique({ where: { id: payload.sub }, include: { teacher: true, student: true } });
    if (!user?.isActive) return next(new Error('Account not found or disabled'));
    socket.data.userId = user.id;
    next();
  } catch { next(new Error('Invalid or expired token')); }
});
io.on('connection', (socket) => {
  socket.data.groups = new Set();
  socket.on('chat:join', async (groupId, acknowledge = () => {}) => {
    try {
      const user = await prisma.user.findUnique({ where: { id: socket.data.userId }, include: { student: true } });
      if (!user?.isActive) throw new Error('Authentication required');
      const group = await canAccessGroup(user, String(groupId));
      const room = `chat:${group.id}`;
      await socket.join(room); socket.data.groups.add(group.id); acknowledge({ ok: true });
    } catch (error) { acknowledge({ ok: false, message: error.status === 403 ? 'Forbidden' : 'Group not found' }); }
  });
  socket.on('chat:leave', (groupId) => { socket.leave(`chat:${groupId}`); socket.data.groups.delete(String(groupId)); });
  socket.on('chat:typing', ({ groupId, name }) => {
    if (!socket.data.groups.has(String(groupId))) return;
    socket.to(`chat:${groupId}`).emit('typing', { groupId, userId: socket.data.userId, name: String(name || '').slice(0, 80) });
  });
});

const port = process.env.PORT || 5000;
server.listen(port, () => console.log(`TutorMate API running on http://localhost:${port}`));

function shutdown(signal) {
  console.log(`${signal} received; closing server`);
  io.close(() => server.close(async () => { await prisma.$disconnect(); process.exit(0); }));
  setTimeout(() => process.exit(1), 10000).unref();
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
