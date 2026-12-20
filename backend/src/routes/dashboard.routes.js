const express = require('express');
const prisma = require('../config/prisma');
const { asyncHandler } = require('../middleware/common');
const { authenticate, authorize } = require('../middleware/auth');
const { todayUtc, round1, attendancePct } = require('../utils/logic');

const router = express.Router();
router.use(authenticate, authorize('TEACHER'));

const DAY = 86400000;

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const today = todayUtc();
    const tomorrow = new Date(today.getTime() + DAY);
    const twoWeeks = new Date(today.getTime() + 14 * DAY);
    const weekAgo = new Date(today.getTime() - 28 * DAY);

    const [
      totalStudents, todaysSessions, todayAtt, targetCount, submissionCount, toReview, upcomingTests,
      recentAtt, marks, recentSubs, recentMarks, newStudents,
    ] = await Promise.all([
      prisma.student.count({ where: { status: 'ACTIVE' } }),
      prisma.classSession.findMany({
        where: { classDate: today, status: { not: 'CANCELLED' } },
        include: { standard: { select: { name: true } }, subject: { select: { name: true } }, batch: { select: { name: true } } },
        orderBy: { startTime: 'asc' },
        take: 10,
      }),
      prisma.attendance.findMany({ where: { session: { classDate: today } }, select: { status: true } }),
      prisma.homeworkTarget.count(),
      prisma.homeworkSubmission.count(),
      prisma.homeworkSubmission.count({ where: { status: { in: ['SUBMITTED', 'LATE'] } } }),
      prisma.exam.findMany({
        where: { examDate: { gte: today, lt: twoWeeks } },
        include: { standard: { select: { name: true } }, subject: { select: { name: true } } },
        orderBy: { examDate: 'asc' },
        take: 5,
      }),
      prisma.attendance.findMany({ where: { session: { classDate: { gte: weekAgo, lt: tomorrow } } }, select: { status: true, session: { select: { classDate: true } } } }),
      prisma.mark.findMany({ select: { percentage: true, exam: { select: { subject: { select: { name: true } } } } } }),
      prisma.homeworkSubmission.findMany({ orderBy: { submittedAt: 'desc' }, take: 5, include: { student: { select: { fullName: true } }, homework: { select: { title: true } } } }),
      prisma.mark.findMany({ orderBy: { updatedAt: 'desc' }, take: 5, include: { student: { select: { fullName: true } }, exam: { select: { title: true, maxMarks: true } } } }),
      prisma.student.findMany({ orderBy: { createdAt: 'desc' }, take: 3, select: { fullName: true, createdAt: true } }),
    ]);

    const weeks = [0, 1, 2, 3].map((w) => {
      const from = new Date(today.getTime() - (4 - w) * 7 * DAY + DAY);
      const to = new Date(from.getTime() + 7 * DAY);
      const rows = recentAtt.filter((a) => a.session.classDate >= from && a.session.classDate < to);
      return { week: `Week ${w + 1}`, percentage: attendancePct(rows) };
    });

    const bySubject = {};
    marks.forEach((m) => (bySubject[m.exam.subject.name] ||= []).push(m.percentage));

    const activity = [
      ...recentSubs.map((s) => ({ kind: 'homework', text: `${s.student.fullName} submitted "${s.homework.title}"`, at: s.submittedAt })),
      ...recentMarks.map((m) => ({ kind: 'marks', text: `${m.student.fullName} scored ${m.marksObtained}/${m.exam.maxMarks} in ${m.exam.title}`, at: m.updatedAt })),
      ...newStudents.map((s) => ({ kind: 'student', text: `${s.fullName} joined`, at: s.createdAt })),
    ].sort((a, b) => b.at - a.at).slice(0, 8);

    res.json({
      stats: {
        totalStudents,
        todaysClasses: todaysSessions.length,
        attendanceToday: attendancePct(todayAtt),
        markedToday: todayAtt.length,
        pendingHomework: Math.max(0, targetCount - submissionCount),
        toReview,
        upcomingTests: upcomingTests.length,
      },
      todaysSessions,
      upcomingTests,
      charts: {
        attendanceTrend: weeks,
        subjectPerformance: Object.entries(bySubject).map(([subject, arr]) => ({ subject, average: round1(arr.reduce((a, b) => a + b, 0) / arr.length) })),
      },
      recentActivity: activity,
    });
  })
);

module.exports = router;
