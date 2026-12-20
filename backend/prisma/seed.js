/* Development seed. Run: npm run prisma:seed
 * Creates one teacher and five demo students with a few weeks of realistic activity,
 * so every screen has real rows to show. Safe to run again (it skips if data exists). */
require('dotenv').config();
const bcrypt = require('bcrypt');
const { PrismaClient } = require('@prisma/client');
const { gradeFor, todayUtc, endOfDayIST } = require('../src/utils/logic');

const prisma = new PrismaClient();

const SUBJECTS = (g) => {
  if (g <= 5) return ['Tamil', 'English', 'Mathematics', 'Environmental Science'];
  if (g <= 10) return ['Tamil', 'English', 'Mathematics', 'Science', 'Social Science'];
  return ['Tamil', 'English', 'Mathematics', 'Physics', 'Chemistry', 'Biology', 'Computer Science', 'Accountancy', 'Economics', 'Business Mathematics'];
};
const ordinal = (n) => `${n}${{ 1: 'st', 2: 'nd', 3: 'rd' }[n] || 'th'}`;
const DAY = 86400000;

async function main() {
  const shopItems = [
    ['pom-beanie','Pom beanie','HAT',120,'#f472b6'], ['graduation-cap','Graduation cap','HAT',200,'#1f2937'], ['wizard-hat','Wizard hat','HAT',350,'#5b3fd1'], ['golden-crown','Golden crown','HAT',500,'#ffc845'],
    ['festival-kurta','Festival kurta','OUTFIT',180,'#f59e0b'], ['explorer-vest','Explorer vest','OUTFIT',300,'#4d7c3a'], ['space-suit','Space suit','OUTFIT',700,'#e5e7eb'],
    ['red-sneakers','Red sneakers','SHOES',150,'#ef4444'], ['trail-boots','Trail boots','SHOES',250,'#92400e'], ['golden-shoes','Golden shoes','SHOES',600,'#f5b301'],
  ];
  for (const [slug, name, category, price, color] of shopItems) await prisma.avatarItem.upsert({ where: { slug }, update: { name, category, price, color, isActive: true }, create: { slug, name, category, price, color } });
  const teacherHash = await bcrypt.hash('Teacher@123', 12);
  const studentHash = await bcrypt.hash('Student@123', 12);
  const today = todayUtc();
  const day = (offset) => new Date(today.getTime() + offset * DAY);

  const std = {};
  const sub = {};
  for (let g = 1; g <= 12; g++) {
    std[g] = await prisma.standard.upsert({ where: { grade: g }, update: {}, create: { grade: g, name: `${ordinal(g)} Standard` } });
    await prisma.chatGroup.upsert({ where: { standardId: std[g].id }, update: { name: `Standard ${g} Class Group` }, create: { standardId: std[g].id, name: `Standard ${g} Class Group` } });
    for (const name of SUBJECTS(g)) {
      sub[`${g}:${name}`] = await prisma.subject.upsert({
        where: { standardId_name: { standardId: std[g].id, name } },
        update: {},
        create: { standardId: std[g].id, name },
      });
    }
  }

  await prisma.user.upsert({
    where: { username: 'teacher' },
    update: {},
    create: {
      username: 'teacher', email: 'teacher@tutormate.test', passwordHash: teacherHash, role: 'TEACHER',
      teacher: { create: { fullName: 'Demo Teacher' } },
    },
  });

  const batch8 = await prisma.batch.upsert({
    where: { name_standardId: { name: 'Evening Batch', standardId: std[8].id } }, update: {},
    create: { name: 'Evening Batch', standardId: std[8].id },
  });
  const batch10 = await prisma.batch.upsert({
    where: { name_standardId: { name: 'Morning Batch', standardId: std[10].id } }, update: {},
    create: { name: 'Morning Batch', standardId: std[10].id },
  });

  const roster = [
    { username: 'arun', name: 'Arun Kumar', adm: 'TM001', g: 8, batch: batch8, guardian: 'Kumar S', phone: '9876500001' },
    { username: 'meena', name: 'Meena Lakshmi', adm: 'TM002', g: 8, batch: batch8, guardian: 'Lakshmi R', phone: '9876500002' },
    { username: 'karthik', name: 'Karthik Raja', adm: 'TM003', g: 8, batch: batch8, guardian: 'Raja M', phone: '9876500003' },
    { username: 'divya', name: 'Divya Priya', adm: 'TM004', g: 10, batch: batch10, guardian: 'Priya N', phone: '9876500004' },
    { username: 'surya', name: 'Surya Prakash', adm: 'TM005', g: 10, batch: batch10, guardian: 'Prakash K', phone: '9876500005' },
  ];

  const students = {};
  for (const [i, r] of roster.entries()) {
    const existing = await prisma.student.findUnique({ where: { admissionNumber: r.adm } });
    if (existing) { students[r.username] = existing; continue; }
    const user = await prisma.user.create({
      data: { username: r.username, email: `${r.username}@tutormate.test`, passwordHash: studentHash, role: 'STUDENT' },
    });
    students[r.username] = await prisma.student.create({
      data: {
        userId: user.id, admissionNumber: r.adm, fullName: r.name, standardId: std[r.g].id,
        schoolName: 'Government Higher Secondary School', guardianName: r.guardian, guardianPhone: r.phone,
        admissionDate: day(-120 + i * 20),
        subjects: { create: SUBJECTS(r.g).slice(0, 5).map((n) => ({ subjectId: sub[`${r.g}:${n}`].id })) },
        enrollments: { create: { batchId: r.batch.id } },
      },
    });
  }

  if ((await prisma.classSession.count()) > 0) return console.log('Activity already seeded, skipping.');

  // Classes: 8th Maths 17:00-18:00 and 10th Science 18:30-19:30 never overlap.
  const mk = (g, subject, batch, offset, start, end) =>
    prisma.classSession.create({
      data: { standardId: std[g].id, subjectId: sub[`${g}:${subject}`].id, batchId: batch.id, classDate: day(offset), startTime: start, endTime: end, location: 'Home Classroom' },
    });
  const pastMaths = [];
  for (const off of [-14, -10, -7, -3]) pastMaths.push(await mk(8, 'Mathematics', batch8, off, '17:00', '18:00'));
  await mk(8, 'Mathematics', batch8, 0, '17:00', '18:00');
  await mk(8, 'English', batch8, 1, '17:00', '18:00');
  const pastSci = [];
  for (const off of [-13, -6, -2]) pastSci.push(await mk(10, 'Science', batch10, off, '18:30', '19:30'));
  await mk(10, 'Science', batch10, 0, '18:30', '19:30');
  await mk(10, 'Mathematics', batch10, 2, '18:30', '19:30');

  const pattern = { arun: ['PRESENT', 'PRESENT', 'PRESENT', 'LATE'], meena: ['PRESENT', 'ABSENT', 'PRESENT', 'PRESENT'], karthik: ['ABSENT', 'PRESENT', 'ABSENT', 'PRESENT'] };
  for (const [u, statuses] of Object.entries(pattern)) {
    for (const [i, s] of pastMaths.entries()) {
      await prisma.attendance.create({ data: { sessionId: s.id, studentId: students[u].id, status: statuses[i] } });
      await prisma.classSession.update({ where: { id: s.id }, data: { status: 'COMPLETED' } });
    }
  }
  const sci = { divya: ['PRESENT', 'PRESENT', 'LATE'], surya: ['PRESENT', 'ABSENT', 'PRESENT'] };
  for (const [u, statuses] of Object.entries(sci)) {
    for (const [i, s] of pastSci.entries()) {
      await prisma.attendance.create({ data: { sessionId: s.id, studentId: students[u].id, status: statuses[i] } });
      await prisma.classSession.update({ where: { id: s.id }, data: { status: 'COMPLETED' } });
    }
  }

  const exam = async (g, subject, title, offset, max, scores) => {
    const e = await prisma.exam.create({
      data: { title, standardId: std[g].id, subjectId: sub[`${g}:${subject}`].id, examDate: day(offset), maxMarks: max, passMarks: Math.ceil(max * 0.35) },
    });
    for (const [u, m] of Object.entries(scores)) {
      const pct = (m / max) * 100;
      await prisma.mark.create({
        data: { examId: e.id, studentId: students[u].id, marksObtained: m, percentage: pct, grade: gradeFor(pct), remarks: pct >= 90 ? 'Excellent work' : null },
      });
    }
  };
  await exam(8, 'Mathematics', 'Monthly Test 1', -20, 100, { arun: 85, meena: 72, karthik: 41 });
  await exam(8, 'Mathematics', 'Unit Test 2', -3, 50, { arun: 47, meena: 38, karthik: 29 });
  await exam(8, 'English', 'Grammar Test', -10, 40, { arun: 33, meena: 36, karthik: 22 });
  await exam(10, 'Science', 'Unit Test 1', -2, 50, { divya: 44, surya: 31 });
  await exam(8, 'Mathematics', 'Monthly Test 2', 4, 100, {});

  const hw = (g, subject, title, description, dueOffset, names) =>
    prisma.homework.create({
      data: {
        title, description, standardId: std[g].id, subjectId: sub[`${g}:${subject}`].id,
        dueDate: endOfDayIST(day(dueOffset).toISOString().slice(0, 10)),
        targets: { create: names.map((n) => ({ studentId: students[n].id })) },
      },
    });
  const all8 = ['arun', 'meena', 'karthik'];
  const old = await hw(8, 'Mathematics', 'Fractions practice sheet', 'Solve exercise 4.2, questions 1 to 12.', -3, all8);
  await prisma.homeworkSubmission.create({
    data: { homeworkId: old.id, studentId: students.arun.id, text: 'Done. Question 9 was tricky.', status: 'REVIEWED', feedback: 'Neat work. Re-check Q9, the answer is 7/12.', reviewedAt: new Date() },
  });
  await prisma.homeworkSubmission.create({
    data: { homeworkId: old.id, studentId: students.meena.id, text: 'Submitted, sorry for the delay.', status: 'LATE' },
  });
  const current = await hw(8, 'Mathematics', 'Algebra worksheet 3', 'Solve questions 1 to 15. Show your steps.', 2, all8);
  await prisma.homeworkSubmission.create({ data: { homeworkId: current.id, studentId: students.arun.id, text: 'All 15 solved.', status: 'SUBMITTED' } });
  await hw(8, 'English', 'Letter writing', 'Write a formal letter to your principal requesting a day of leave.', 5, all8);
  await hw(10, 'Science', 'Chapter 5 notes', 'Prepare short notes on chemical reactions.', 3, ['divya', 'surya']);

  console.log('Seed complete.');
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
