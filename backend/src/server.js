require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const path = require('path');
const http = require('http');
const jwt = require('jsonwebtoken');
const { Server } = require('socket.io');
const prisma = require('./config/prisma');
const { canAccessGroup } = require('./routes/chat.routes');

const { errorHandler, notFound } = require('./middleware/common');

if (!process.env.JWT_SECRET) {
  console.error('JWT_SECRET is not set. Copy .env.example to .env first.');
  process.exit(1);
}

const app = express();

app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors({ origin: process.env.CLIENT_URL || 'http://localhost:5173', credentials: true }));
app.use(express.json({ limit: '1mb' }));
if (process.env.NODE_ENV !== 'test') app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));
app.use('/uploads', express.static(path.join(process.cwd(), process.env.UPLOAD_DIR || 'uploads')));

app.get('/api/health', (req, res) => res.json({ status: 'ok' }));

// Teacher-only modules enforce authorize('TEACHER') inside each router.
// /api/me/* is student-only and derives the student from the token, never from the URL.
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
const io = new Server(server, { cors: { origin: process.env.CLIENT_URL || 'http://localhost:5173', credentials: true } });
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
