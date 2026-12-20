require('dotenv').config();
const { PrismaClient } = require('@prisma/client');
const { attendancePoints, homeworkPoints, testPoints, setEvent } = require('../src/utils/points');
const prisma = new PrismaClient();

async function main() {
  const [attendance, submissions, marks] = await Promise.all([
    prisma.attendance.findMany({ include: { student: { select: { standardId: true } } } }),
    prisma.homeworkSubmission.findMany({ include: { student: { select: { standardId: true } }, homework: { select: { dueDate: true } } } }),
    prisma.mark.findMany({ include: { student: { select: { standardId: true } } } }),
  ]);
  for (const a of attendance) await setEvent(prisma, { studentId: a.studentId, standardId: a.student.standardId, source: 'ATTENDANCE', sourceId: a.id, points: attendancePoints(a.status) });
  for (const s of submissions) await setEvent(prisma, { studentId: s.studentId, standardId: s.student.standardId, source: 'HOMEWORK', sourceId: s.id, points: homeworkPoints({ late: s.status === 'LATE' || s.submittedAt > s.homework.dueDate, reviewed: s.status === 'REVIEWED' }) });
  for (const m of marks) await setEvent(prisma, { studentId: m.studentId, standardId: m.student.standardId, source: 'TEST', sourceId: m.id, points: testPoints(m.percentage) });
  console.log(`Backfilled ${attendance.length} attendance, ${submissions.length} homework, and ${marks.length} test events.`);
}
main().catch((e) => { console.error(e); process.exitCode = 1; }).finally(() => prisma.$disconnect());
