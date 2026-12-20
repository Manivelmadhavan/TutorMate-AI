const prisma = require('../config/prisma');
const { attendancePct, round1 } = require('./logic');
const { paginate } = require('./paginate');
const { DEFAULT_PAGE_SIZE } = require('../config/pagination');

// One source of truth for a student's progress. The teacher report and the student's own
// dashboard both call this, so the numbers can never disagree.
async function buildStudentReport(studentId, { page = 1, pageSize = DEFAULT_PAGE_SIZE } = {}) {
  const student = await prisma.student.findUnique({
    where: { id: studentId },
    include: { standard: { select: { name: true } }, enrollments: { where: { leftAt: null }, include: { batch: { select: { name: true } } } } },
  });
  if (!student) return null;

  const [attendance, targets, submissions, marksAggregate, marksPage, markGroups] = await Promise.all([
    prisma.attendance.findMany({
      where: { studentId },
      select: { status: true, session: { select: { classDate: true } } },
    }),
    prisma.homeworkTarget.findMany({ where: { studentId }, include: { homework: { select: { dueDate: true } } } }),
    prisma.homeworkSubmission.findMany({ where: { studentId }, select: { status: true } }),
    prisma.mark.aggregate({ where: { studentId }, _avg: { percentage: true }, _count: { id: true } }),
    paginate({ prisma, model: 'mark', where: { studentId }, orderBy: [{ exam: { examDate: 'desc' } }], page, pageSize,
      include: { exam: { select: { id: true, title: true, examDate: true, maxMarks: true, subject: { select: { name: true } } } } } }),
    prisma.mark.groupBy({ by: ['examId'], where: { studentId }, _avg: { percentage: true } }),
  ]);

  // Attendance: overall + last 6 calendar months.
  const now = new Date();
  const monthly = [];
  for (let i = 5; i >= 0; i--) {
    const from = new Date(Date.UTC(now.getFullYear(), now.getMonth() - i, 1));
    const to = new Date(Date.UTC(now.getFullYear(), now.getMonth() - i + 1, 1));
    const inMonth = attendance.filter((a) => a.session.classDate >= from && a.session.classDate < to);
    monthly.push({ month: from.toLocaleString('en-IN', { month: 'short', timeZone: 'UTC' }), percentage: attendancePct(inMonth), classes: inMonth.length });
  }
  const count = (s) => attendance.filter((a) => a.status === s).length;

  // Homework completion.
  const overdueUnsubmitted = targets.filter((t) => t.homework.dueDate < now).length - submissions.filter((s) => s).length;
  const submitted = submissions.length;
  const homework = {
    assigned: targets.length,
    submitted,
    reviewed: submissions.filter((s) => s.status === 'REVIEWED').length,
    late: submissions.filter((s) => s.status === 'LATE').length,
    pending: Math.max(0, targets.length - submitted),
    completionPct: targets.length ? round1((submitted / targets.length) * 100) : null,
    overdueUnsubmitted: Math.max(0, overdueUnsubmitted),
  };

  // Marks trend with rank in each test.
  const trend = (await Promise.all(marksPage.data.map(async (m) => ({
      examId: m.exam.id,
      test: m.exam.title,
      subject: m.exam.subject.name,
      date: m.exam.examDate,
      marksObtained: m.marksObtained,
      maxMarks: m.exam.maxMarks,
      percentage: round1(m.percentage),
      grade: m.grade,
      remarks: m.remarks,
      rank: 1 + await prisma.mark.count({ where: { examId: m.examId, marksObtained: { gt: m.marksObtained } } }),
      outOf: await prisma.mark.count({ where: { examId: m.examId } }),
    })))).sort((a, b) => new Date(a.date) - new Date(b.date));
  const groupedExams = await prisma.exam.findMany({ where: { id: { in: markGroups.map((g) => g.examId) } }, select: { id: true, subject: { select: { name: true } } } });
  const subjectAvgs = {};
  for (const g of markGroups) { const subject = groupedExams.find((e) => e.id === g.examId)?.subject.name; if (subject) (subjectAvgs[subject] ||= []).push(g._avg.percentage || 0); }

  return {
    student: {
      id: student.id, fullName: student.fullName, admissionNumber: student.admissionNumber, profileImageUrl: student.profileImageUrl,
      standard: student.standard.name, batches: student.enrollments.map((e) => e.batch.name),
    },
    attendance: {
      percentage: attendancePct(attendance), present: count('PRESENT'), late: count('LATE'), absent: count('ABSENT'),
      total: attendance.length, monthly,
    },
    homework,
    marks: {
      average: marksAggregate._count.id ? round1(marksAggregate._avg.percentage) : null,
      trend,
      meta: marksPage.meta,
      bySubject: Object.entries(subjectAvgs).map(([subject, arr]) => ({ subject, average: round1(arr.reduce((a, b) => a + b, 0) / arr.length) })),
    },
  };
}

module.exports = { buildStudentReport };
