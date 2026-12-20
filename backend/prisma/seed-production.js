require('dotenv').config();
const bcrypt = require('bcrypt');
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();
const subjectsFor = (grade) => grade <= 5
  ? ['Tamil', 'English', 'Mathematics', 'Environmental Science']
  : grade <= 10
    ? ['Tamil', 'English', 'Mathematics', 'Science', 'Social Science']
    : ['Tamil', 'English', 'Mathematics', 'Physics', 'Chemistry', 'Biology', 'Computer Science', 'Accountancy', 'Economics', 'Business Mathematics'];
const ordinal = (n) => `${n}${({ 1: 'st', 2: 'nd', 3: 'rd' })[n] || 'th'}`;

async function main() {
  const email = process.env.TEACHER_EMAIL?.trim().toLowerCase();
  const password = process.env.TEACHER_PASSWORD;
  const name = process.env.TEACHER_NAME?.trim();
  if (!email || !password || password.length < 12 || !name) throw new Error('Set TEACHER_EMAIL, TEACHER_NAME, and a TEACHER_PASSWORD of at least 12 characters');
  const username = email.split('@')[0].replace(/[^a-z0-9_.-]/g, '').slice(0, 40);
  if (username.length < 3) throw new Error('TEACHER_EMAIL must produce a username with at least 3 valid characters');
  const hash = await bcrypt.hash(password, 12);
  await prisma.$transaction(async (tx) => {
    const user = await tx.user.upsert({
      where: { email },
      update: { passwordHash: hash, isActive: true, mustChangePassword: true },
      create: { username, email, passwordHash: hash, role: 'TEACHER', mustChangePassword: true, teacher: { create: { fullName: name } } },
    });
    await tx.teacher.upsert({ where: { userId: user.id }, update: { fullName: name }, create: { userId: user.id, fullName: name } });
    for (let grade = 1; grade <= 12; grade++) {
      const standard = await tx.standard.upsert({ where: { grade }, update: {}, create: { grade, name: `${ordinal(grade)} Standard` } });
      for (const subject of subjectsFor(grade)) {
        await tx.subject.upsert({ where: { standardId_name: { standardId: standard.id, name: subject } }, update: { isActive: true }, create: { standardId: standard.id, name: subject } });
      }
      await tx.chatGroup.upsert({ where: { standardId: standard.id }, update: {}, create: { standardId: standard.id, name: `Standard ${grade} Class Group` } });
    }
  }, { maxWait: 15000, timeout: 120000 });
  console.log(`Production teacher seeded for ${email}; a password change is required at first login.`);
}

main().catch((error) => { console.error('Production seed failed:', error.message); process.exitCode = 1; }).finally(() => prisma.$disconnect());
