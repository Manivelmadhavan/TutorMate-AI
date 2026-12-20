const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs/promises');
const crypto = require('crypto');
const { z } = require('zod');
const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');
const { asyncHandler } = require('../middleware/common');
const { authenticate } = require('../middleware/auth');
const { uploadBuffer, signedPrivateUrl, deleteRemote } = require('../services/storage');

const router = express.Router();
router.use(authenticate);
const fileDir = path.join(process.cwd(), 'private-chat-files');
const FILES = {
  '.jpg': ['image/jpeg', 'IMAGE'], '.jpeg': ['image/jpeg', 'IMAGE'], '.png': ['image/png', 'IMAGE'], '.webp': ['image/webp', 'IMAGE'],
  '.pdf': ['application/pdf', 'FILE'], '.doc': ['application/msword', 'FILE'], '.docx': ['application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'FILE'],
  '.xls': ['application/vnd.ms-excel', 'FILE'], '.xlsx': ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'FILE'],
  '.ppt': ['application/vnd.ms-powerpoint', 'FILE'], '.pptx': ['application/vnd.openxmlformats-officedocument.presentationml.presentation', 'FILE'],
  '.txt': ['text/plain', 'FILE'], '.zip': ['application/zip', 'FILE'],
};
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });
const buckets = new Map();
function rateLimit(req) {
  const now = Date.now(); const prev = buckets.get(req.user.id) || [];
  const recent = prev.filter((t) => now - t < 60000);
  if (recent.length >= 20) throw new ApiError(429, 'Please wait before sending more messages');
  recent.push(now); buckets.set(req.user.id, recent);
}
function io(req, event, payload, room) { req.app.get('io')?.to(room || `chat:${payload.groupId}`).emit(event, payload); }
function safeName(name) { return path.basename(name).replace(/[^\w. ()-]/g, '_').slice(0, 160) || 'attachment'; }
function shapeMessage(m, currentUserId, readers = []) {
  const reactions = {};
  for (const r of m.reactions || []) { (reactions[r.emoji] ||= []).push(r.userId); }
  return { ...m, sender: { id: m.sender.id, role: m.sender.role, name: m.sender.teacher?.fullName || m.sender.student?.fullName || m.sender.username, imageUrl: m.sender.student?.profileImageUrl || m.sender.student?.avatar?.nickname || null },
    replyTo: m.replyTo ? { id: m.replyTo.id, type: m.replyTo.type, body: m.replyTo.deletedAt ? 'This message was deleted' : m.replyTo.body, fileName: m.replyTo.fileName, deletedAt: m.replyTo.deletedAt } : null,
    reactions: Object.entries(reactions).map(([emoji, users]) => ({ emoji, count: users.length, mine: users.includes(currentUserId) })),
    seenBy: readers.filter((r) => r.lastReadAt >= m.createdAt).map((r) => r.user?.student?.fullName || r.user?.teacher?.fullName || r.user?.username),
  };
}
async function canAccessGroup(user, groupId) {
  const group = await prisma.chatGroup.findUnique({ where: { id: groupId }, include: { standard: true } });
  if (!group) throw new ApiError(404, 'Chat group not found');
  if (user.role === 'TEACHER') return group;
  const student = await prisma.student.findUnique({ where: { userId: user.id }, select: { standardId: true } });
  if (!student || student.standardId !== group.standardId) throw new ApiError(403, 'You cannot access this class group');
  return group;
}
async function getMessage(user, messageId) {
  const message = await prisma.chatMessage.findUnique({ where: { id: messageId }, include: { group: true } });
  if (!message) throw new ApiError(404, 'Message not found');
  await canAccessGroup(user, message.groupId);
  return message;
}
const includeMessage = {
  sender: { select: { id: true, username: true, role: true, teacher: { select: { fullName: true } }, student: { select: { fullName: true, profileImageUrl: true, avatar: { select: { nickname: true } } } } } },
  replyTo: { select: { id: true, type: true, body: true, fileName: true, deletedAt: true } },
  reactions: { select: { userId: true, emoji: true } },
};

router.get('/groups', asyncHandler(async (req, res) => {
  const groups = req.user.role === 'TEACHER'
    ? await prisma.chatGroup.findMany({ include: { standard: true }, orderBy: { standard: { grade: 'asc' } } })
    : await prisma.chatGroup.findMany({ where: { standardId: req.user.student.standardId }, include: { standard: true } });
  const data = await Promise.all(groups.map(async (group) => {
    const read = await prisma.chatRead.findUnique({ where: { groupId_userId: { groupId: group.id, userId: req.user.id } } });
    const clear = await prisma.chatClear.findUnique({ where: { groupId_userId: { groupId: group.id, userId: req.user.id } } });
    const since = read?.lastReadAt || new Date(0);
    const where = { groupId: group.id, createdAt: { gt: since }, senderUserId: { not: req.user.id }, deletedAt: null, ...(clear && { createdAt: { gt: clear.clearedAt > since ? clear.clearedAt : since } }) };
    const [unreadCount, lastMessage, pinned, muted] = await Promise.all([
      prisma.chatMessage.count({ where }),
      prisma.chatMessage.findFirst({ where: { groupId: group.id, ...(clear && { createdAt: { gt: clear.clearedAt } }) }, orderBy: { createdAt: 'desc' }, include: { sender: { select: { username: true, teacher: true, student: true } } } }),
      prisma.chatMessage.findFirst({ where: { groupId: group.id, pinnedAt: { not: null }, deletedAt: null }, orderBy: { pinnedAt: 'desc' }, select: { id: true, body: true, type: true, fileName: true } }),
      req.user.role === 'STUDENT' ? prisma.chatMute.findUnique({ where: { groupId_studentId: { groupId: group.id, studentId: req.user.student.id } } }) : null,
    ]);
    return { id: group.id, name: group.name, standardId: group.standardId, grade: group.standard.grade, onlyTeacherCanSend: group.onlyTeacherCanSend,
      unreadCount, lastMessage: lastMessage ? { id: lastMessage.id, body: lastMessage.deletedAt ? 'This message was deleted' : lastMessage.body || lastMessage.fileName, createdAt: lastMessage.createdAt } : null, pinned, muted: muted && (!muted.mutedUntil || muted.mutedUntil > new Date()) };
  }));
  res.json({ data });
}));

router.get('/groups/:id/messages', asyncHandler(async (req, res) => {
  const group = await canAccessGroup(req.user, req.params.id);
  const limit = Math.min(30, Math.max(1, Number(req.query.limit) || 30));
  const cursorDate = req.query.cursor ? new Date(String(req.query.cursor)) : null;
  if (cursorDate && Number.isNaN(cursorDate.getTime())) throw new ApiError(400, 'Invalid cursor');
  const [clear, hidden] = await Promise.all([
    prisma.chatClear.findUnique({ where: { groupId_userId: { groupId: group.id, userId: req.user.id } } }),
    prisma.chatMessageHidden.findMany({ where: { userId: req.user.id }, select: { messageId: true } }),
  ]);
  const messages = await prisma.chatMessage.findMany({ where: { groupId: group.id, ...(cursorDate && { createdAt: { lt: cursorDate } }), ...(clear && { createdAt: { gt: clear.clearedAt } }), id: { notIn: hidden.map((x) => x.messageId) } },
    orderBy: { createdAt: 'desc' }, take: limit + 1, include: includeMessage });
  const hasMore = messages.length > limit; const page = messages.slice(0, limit).reverse();
  const readers = req.user.role === 'TEACHER' ? await prisma.chatRead.findMany({ where: { groupId: group.id }, include: { user: { select: { username: true, student: { select: { fullName: true } }, teacher: { select: { fullName: true } } } } } }) : [];
  res.json({ data: page.map((m) => shapeMessage(m, req.user.id, readers)), nextCursor: hasMore ? page[0]?.createdAt : null, pinned: await prisma.chatMessage.findFirst({ where: { groupId: group.id, pinnedAt: { not: null }, deletedAt: null }, orderBy: { pinnedAt: 'desc' }, include: includeMessage }) });
}));

router.post('/groups/:id/messages', upload.single('file'), asyncHandler(async (req, res) => {
  const group = await canAccessGroup(req.user, req.params.id);
  rateLimit(req);
  if (req.user.role === 'STUDENT') {
    const mute = await prisma.chatMute.findUnique({ where: { groupId_studentId: { groupId: group.id, studentId: req.user.student.id } } });
    if (group.onlyTeacherCanSend || (mute && (!mute.mutedUntil || mute.mutedUntil > new Date()))) throw new ApiError(403, group.onlyTeacherCanSend ? 'Only the teacher can send messages here' : 'You are muted in this group');
  }
  let body = String(req.body.body || '').trim();
  const replyToId = req.body.replyToId || null;
  if (req.file) {
    const ext = path.extname(req.file.originalname).toLowerCase(); const spec = FILES[ext];
    if (!spec || req.file.mimetype !== spec[0]) throw new ApiError(400, 'File extension and type are not allowed');
    if (spec[1] === 'IMAGE' && req.file.size > 5 * 1024 * 1024) throw new ApiError(400, 'Photos must be 5 MB or smaller');
    let storedName;
    if (process.env.NODE_ENV === 'production' || process.env.UPLOAD_STORAGE === 'cloudinary') {
      storedName = (await uploadBuffer(req.file.buffer, { resourceType: spec[1] === 'IMAGE' ? 'image' : 'raw', privateFile: true })).storageId;
    } else {
      await fs.mkdir(fileDir, { recursive: true });
      storedName = `${crypto.randomUUID()}${ext}`;
      await fs.writeFile(path.join(fileDir, storedName), req.file.buffer, { flag: 'wx' });
    }
    const message = await prisma.chatMessage.create({ data: { groupId: group.id, senderUserId: req.user.id, type: spec[1], body: body || null, fileUrl: storedName, fileName: safeName(req.file.originalname), fileMime: spec[0], fileSize: req.file.size, replyToId }, include: includeMessage });
    const shaped = shapeMessage(message, req.user.id); io(req, 'message:new', { groupId: group.id, message: shaped }); return res.status(201).json({ data: shaped });
  }
  const parsed = z.object({ body: z.string().trim().min(1).max(2000), replyToId: z.string().uuid().nullable().optional() }).safeParse({ body, replyToId });
  if (!parsed.success) throw new ApiError(400, 'Message must contain 1 to 2000 characters');
  if (replyToId) { const target = await getMessage(req.user, replyToId); if (target.groupId !== group.id) throw new ApiError(400, 'Reply must be in this group'); }
  const message = await prisma.chatMessage.create({ data: { groupId: group.id, senderUserId: req.user.id, body, replyToId }, include: includeMessage });
  const shaped = shapeMessage(message, req.user.id); io(req, 'message:new', { groupId: group.id, message: shaped }); res.status(201).json({ data: shaped });
}));

router.put('/messages/:id', asyncHandler(async (req, res) => {
  const parsed = z.object({ body: z.string().trim().min(1).max(2000) }).safeParse(req.body); if (!parsed.success) throw new ApiError(400, 'Message must contain 1 to 2000 characters');
  const msg = await getMessage(req.user, req.params.id);
  if (msg.senderUserId !== req.user.id || msg.type !== 'TEXT' || msg.deletedAt || Date.now() - msg.createdAt.getTime() > 15 * 60000) throw new ApiError(403, 'This message can no longer be edited');
  const message = await prisma.chatMessage.update({ where: { id: msg.id }, data: { body: parsed.data.body, editedAt: new Date() }, include: includeMessage });
  const shaped = shapeMessage(message, req.user.id); io(req, 'message:updated', { groupId: msg.groupId, message: shaped }); res.json({ data: shaped });
}));

router.delete('/messages/:id', asyncHandler(async (req, res) => {
  const scope = z.enum(['me', 'everyone']).safeParse(req.query.scope); if (!scope.success) throw new ApiError(400, 'scope must be me or everyone');
  const msg = await getMessage(req.user, req.params.id);
  if (scope.data === 'me') { await prisma.chatMessageHidden.upsert({ where: { messageId_userId: { messageId: msg.id, userId: req.user.id } }, create: { messageId: msg.id, userId: req.user.id }, update: {} }); return res.json({ ok: true, hidden: true }); }
  if (req.user.role !== 'TEACHER' && (msg.senderUserId !== req.user.id || Date.now() - msg.createdAt.getTime() > 3600000)) throw new ApiError(403, 'You can delete only your own message within one hour');
  if (!msg.deletedAt && msg.fileUrl) {
    if (process.env.NODE_ENV === 'production' || process.env.UPLOAD_STORAGE === 'cloudinary') await deleteRemote(msg.fileUrl, msg.type === 'IMAGE' ? 'image' : 'raw', true);
    else await fs.rm(path.join(fileDir, path.basename(msg.fileUrl)), { force: true });
  }
  const message = await prisma.chatMessage.update({ where: { id: msg.id }, data: { body: null, fileUrl: null, fileName: null, fileMime: null, fileSize: null, deletedAt: new Date(), deletedBy: req.user.role === 'TEACHER' ? 'TEACHER' : 'SENDER', pinnedAt: null }, include: includeMessage });
  const shaped = shapeMessage(message, req.user.id); io(req, 'message:deleted', { groupId: msg.groupId, message: shaped }); res.json({ data: shaped });
}));

router.post('/messages/:id/reactions', asyncHandler(async (req, res) => {
  const parsed = z.object({ emoji: z.string().min(1).max(16) }).safeParse(req.body); if (!parsed.success) throw new ApiError(400, 'A valid emoji is required');
  const msg = await getMessage(req.user, req.params.id); if (msg.deletedAt) throw new ApiError(400, 'Deleted messages cannot be reacted to');
  const key = { messageId_userId_emoji: { messageId: msg.id, userId: req.user.id, emoji: parsed.data.emoji } };
  const existing = await prisma.chatReaction.findUnique({ where: key });
  if (existing) await prisma.chatReaction.delete({ where: key }); else await prisma.chatReaction.create({ data: { messageId: msg.id, userId: req.user.id, emoji: parsed.data.emoji } });
  const reactions = await prisma.chatReaction.findMany({ where: { messageId: msg.id } });
  io(req, 'reaction:changed', { groupId: msg.groupId, messageId: msg.id, reactions }); res.json({ data: reactions });
}));
router.post('/messages/:id/pin', asyncHandler(async (req, res) => {
  if (req.user.role !== 'TEACHER') throw new ApiError(403, 'Teacher access required'); const msg = await getMessage(req.user, req.params.id);
  const message = await prisma.chatMessage.update({ where: { id: msg.id }, data: { pinnedAt: msg.pinnedAt ? null : new Date() }, include: includeMessage });
  const shaped = shapeMessage(message, req.user.id); io(req, 'message:updated', { groupId: msg.groupId, message: shaped }); res.json({ data: shaped });
}));
router.post('/groups/:id/read', asyncHandler(async (req, res) => {
  const group = await canAccessGroup(req.user, req.params.id); const read = await prisma.chatRead.upsert({ where: { groupId_userId: { groupId: group.id, userId: req.user.id } }, create: { groupId: group.id, userId: req.user.id, lastReadAt: new Date() }, update: { lastReadAt: new Date() } });
  io(req, 'read', { groupId: group.id, userId: req.user.id, lastReadAt: read.lastReadAt }); res.json({ data: read });
}));
router.post('/groups/:id/clear', asyncHandler(async (req, res) => {
  const group = await canAccessGroup(req.user, req.params.id); await prisma.chatClear.upsert({ where: { groupId_userId: { groupId: group.id, userId: req.user.id } }, create: { groupId: group.id, userId: req.user.id, clearedAt: new Date() }, update: { clearedAt: new Date() } }); res.json({ ok: true });
}));
router.get('/groups/:id/search', asyncHandler(async (req, res) => {
  const group = await canAccessGroup(req.user, req.params.id); const q = z.string().trim().min(1).max(100).safeParse(req.query.q); if (!q.success) throw new ApiError(400, 'Search text is required');
  const clear = await prisma.chatClear.findUnique({ where: { groupId_userId: { groupId: group.id, userId: req.user.id } } });
  const rows = await prisma.chatMessage.findMany({ where: { groupId: group.id, body: { contains: q.data, mode: 'insensitive' }, deletedAt: null, ...(clear && { createdAt: { gt: clear.clearedAt } }), hiddenBy: { none: { userId: req.user.id } } }, take: 50, orderBy: { createdAt: 'desc' }, include: includeMessage }); res.json({ data: rows.map((m) => shapeMessage(m, req.user.id)) });
}));
router.put('/groups/:id/settings', asyncHandler(async (req, res) => {
  if (req.user.role !== 'TEACHER') throw new ApiError(403, 'Teacher access required'); const group = await canAccessGroup(req.user, req.params.id);
  const parsed = z.object({ onlyTeacherCanSend: z.boolean() }).safeParse(req.body); if (!parsed.success) throw new ApiError(400, 'Invalid group settings');
  res.json({ data: await prisma.chatGroup.update({ where: { id: group.id }, data: parsed.data }) });
}));
router.post('/groups/:id/mute/:studentId', asyncHandler(async (req, res) => {
  if (req.user.role !== 'TEACHER') throw new ApiError(403, 'Teacher access required'); const group = await canAccessGroup(req.user, req.params.id);
  const student = await prisma.student.findUnique({ where: { id: req.params.studentId } }); if (!student || student.standardId !== group.standardId) throw new ApiError(404, 'Student not found in this group');
  const until = req.body?.mutedUntil ? new Date(req.body.mutedUntil) : null; if (until && Number.isNaN(until.getTime())) throw new ApiError(400, 'Invalid mute time');
  res.json({ data: await prisma.chatMute.upsert({ where: { groupId_studentId: { groupId: group.id, studentId: student.id } }, create: { groupId: group.id, studentId: student.id, mutedUntil: until }, update: { mutedUntil: until } }) });
}));
router.delete('/groups/:id/mute/:studentId', asyncHandler(async (req, res) => {
  if (req.user.role !== 'TEACHER') throw new ApiError(403, 'Teacher access required'); const group = await canAccessGroup(req.user, req.params.id);
  await prisma.chatMute.deleteMany({ where: { groupId: group.id, studentId: req.params.studentId } }); res.json({ ok: true });
}));
router.get('/files/:messageId', asyncHandler(async (req, res) => {
  const msg = await getMessage(req.user, req.params.messageId); if (!msg.fileUrl || msg.deletedAt) throw new ApiError(404, 'File not found');
  const [clear, hidden] = await Promise.all([
    prisma.chatClear.findUnique({ where: { groupId_userId: { groupId: msg.groupId, userId: req.user.id } } }),
    prisma.chatMessageHidden.findUnique({ where: { messageId_userId: { messageId: msg.id, userId: req.user.id } } }),
  ]);
  if (hidden || (clear && msg.createdAt <= clear.clearedAt)) throw new ApiError(404, 'File not found');
  if (process.env.NODE_ENV === 'production' || process.env.UPLOAD_STORAGE === 'cloudinary') return res.redirect(302, signedPrivateUrl(msg.fileUrl, msg.type === 'IMAGE' ? 'image' : 'raw'));
  const filePath = path.join(fileDir, path.basename(msg.fileUrl)); res.type(msg.fileMime || 'application/octet-stream');
  res.attachment(msg.fileName || 'download'); res.sendFile(filePath, (err) => { if (err && !res.headersSent) res.status(404).json({ message: 'File not found' }); });
}));

module.exports = { router, canAccessGroup };
