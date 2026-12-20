// End-to-end check against a RUNNING server (after migrate + seed).
//   npm run dev        (in one terminal)
//   npm run smoke      (in another)  — API_URL defaults to http://localhost:5000/api
const API = process.env.API_URL || 'http://localhost:5000/api';
let passed = 0;
const ok = (c, m) => { if (!c) { console.error('✗ FAIL:', m); process.exit(1); } passed++; console.log('✓', m); };

async function call(method, path, token, body) {
  const r = await fetch(API + path, { method, headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) }, body: body ? JSON.stringify(body) : undefined });
  let data = null; try { data = await r.json(); } catch { /* empty */ }
  return { status: r.status, data };
}
const login = (identifier, password) => call('POST', '/auth/login', null, { identifier, password });
const ymd = (d) => d.toISOString().slice(0, 10);

(async () => {
  const run = Date.now().toString().slice(-6);
  const bad = await login('teacher', 'wrong-password');
  ok(bad.status === 401, 'wrong password is rejected (401)');

  const t = await login('teacher', 'Teacher@123');
  ok(t.status === 200 && t.data.user.role === 'TEACHER', 'teacher logs in, role detected by server');
  const T = t.data.token;
  ok((await login('teacher@tutormate.test', 'Teacher@123')).status === 200, 'login also works with email');

  const stds = (await call('GET', '/standards', T)).data.data;
  const std = stds.find((s) => s.grade === 8);
  const subjects = (await call('GET', '/subjects', T)).data.data.filter((s) => s.standardId === std.id);
  ok(subjects.length > 0, 'standard 8 has subjects');

  const uname = `smoke${run}`;
  const created = await call('POST', '/students', T, { fullName: 'Smoke Test', admissionNumber: `SM${run}`, username: uname, password: 'Temp@12345', standardId: std.id, subjectIds: [], guardianPhone: '9876543210' });
  ok(created.status === 201, 'teacher creates a student with login');
  const sid = created.data.data.id;
  ok((await call('POST', '/students', T, { fullName: 'Dup', admissionNumber: `SD${run}`, username: uname, password: 'Temp@12345', standardId: std.id })).status === 409, 'duplicate username returns 409');

  const day = ymd(new Date(Date.now() + 86400000 * 3));
  const cls = await call('POST', '/schedule', T, { standardId: std.id, subjectId: subjects[0].id, classDate: day, startTime: '06:00', endTime: '07:00' });
  ok(cls.status === 201, 'teacher schedules a class');
  const clash = await call('POST', '/schedule', T, { standardId: std.id, subjectId: subjects[0].id, classDate: day, startTime: '06:30', endTime: '07:30' });
  ok(clash.status === 409, 'overlapping class is blocked (409)');
  const sessionId = (cls.data.data[0] || cls.data.data).id;

  const att = await call('PUT', `/attendance/session/${sessionId}`, T, { records: [{ studentId: sid, status: 'PRESENT' }] });
  ok(att.status === 200, 'teacher marks attendance');

  const due = ymd(new Date(Date.now() + 86400000 * 5));
  const hw = await call('POST', '/homework', T, { title: 'Smoke homework', description: 'Solve ex 1', standardId: std.id, subjectId: subjects[0].id, dueDate: due, studentIds: [sid] });
  ok(hw.status === 201, 'teacher assigns homework to selected student');
  const hwId = hw.data.data.id;

  const exam = await call('POST', '/exams', T, { title: 'Smoke test', standardId: std.id, subjectId: subjects[0].id, examDate: ymd(new Date()), maxMarks: 50 });
  ok(exam.status === 201, 'teacher creates a test');
  const examId = exam.data.data.id;
  ok((await call('PUT', `/exams/${examId}/marks`, T, { entries: [{ studentId: sid, marksObtained: 51 }] })).status === 400, 'marks above maximum are rejected');
  ok((await call('PUT', `/exams/${examId}/marks`, T, { entries: [{ studentId: sid, marksObtained: 46 }] })).status === 200, 'teacher enters marks');

  // ---- student side
  const s = await login(uname, 'Temp@12345');
  ok(s.status === 200 && s.data.user.role === 'STUDENT' && s.data.user.mustChangePassword, 'new student logs in and is asked to change password');
  const S = s.data.token;
  ok((await call('GET', '/game/leaderboard', S)).status === 403, 'students cannot access teacher leaderboard');
  ok((await call('GET', '/game/rules', S)).status === 403, 'students cannot access teacher reward rules');
  const rewards = await call('GET', '/me/game/summary', S);
  ok(rewards.status === 200 && rewards.data.data.earned === 10 + 234, 'attendance and 92% test points are added once');
  const studentBoard = await call('GET', '/me/game/leaderboard', S);
  const std10 = stds.find((x) => x.grade === 10);
  const std10Students = await call('GET', `/students?standardId=${std10.id}&pageSize=100`, T);
  const otherStandardId = std10Students.data.data.find((x) => x.user.username === 'divya')?.id;
  ok(studentBoard.status === 200 && studentBoard.data.data.some((x) => x.id === sid) && !studentBoard.data.data.some((x) => x.id === otherStandardId), 'student leaderboard includes self but never a different standard');
  ok((await call('GET', `/game/leaderboard?standardId=${std.id}`, T)).status === 200, 'teacher can open a selected standard leaderboard');
  const shop = await call('GET', '/me/game/shop', S);
  ok(shop.status === 200 && shop.data.data.length >= 10, 'student shop loads seeded items');
  const affordable = shop.data.data.find((i) => !i.owned && i.price <= rewards.data.data.spendable);
  const tooExpensive = shop.data.data.find((i) => !i.owned && i.price > rewards.data.data.spendable);
  if (affordable && tooExpensive) {
    ok((await call('POST', `/me/game/shop/${tooExpensive.id}/buy`, S, {})).status === 400, 'purchase without enough points returns 400');
    ok((await call('POST', `/me/game/shop/${affordable.id}/buy`, S, {})).status === 201, 'student buys an affordable item');
    ok((await call('POST', `/me/game/shop/${affordable.id}/buy`, S, {})).status === 409, 'buying the same item twice returns 409');
    const slot = { HAT: 'hatId', OUTFIT: 'outfitId', SHOES: 'shoesId' }[affordable.category];
    ok((await call('PUT', '/me/game/avatar', S, { [slot]: affordable.id })).status === 200, 'student equips an owned item');
    ok((await call('PUT', '/me/game/avatar', S, { [slot]: tooExpensive.id })).status === 400, 'student cannot equip an unowned item');
    ok((await call('GET', '/me/game/summary', S)).data.data.earned === rewards.data.data.earned, 'shop spending never reduces earned leaderboard points');
  }
  ok((await call('GET', '/me/dashboard', S)).status === 200, 'student dashboard loads');
  ok((await call('GET', '/me/schedule', S)).data.data.some((x) => x.id === sessionId), 'student sees the scheduled class');
  ok((await call('GET', '/me/homework', S)).data.data.some((x) => x.id === hwId), 'student sees assigned homework');
  ok((await call('POST', `/me/homework/${hwId}/submit`, S, { text: 'My answer' })).status === 201, 'student submits homework');
  ok((await call('PUT', `/homework/${hwId}/review/${sid}`, T, { feedback: 'Well done' })).status === 200, 'teacher reviews with feedback');
  const reviewedRewards = await call('GET', '/me/game/summary', S);
  ok(reviewedRewards.status === 200 && reviewedRewards.data.data.earned === 10 + 234 + 25, 'reviewed homework adds its base points and one review bonus');
  ok((await call('POST', `/me/homework/${hwId}/submit`, S, { text: 'edit' })).status === 400, 'reviewed homework cannot be changed');
  const marks = await call('GET', '/me/marks', S);
  ok(marks.data.data.trend.some((m) => m.percentage === 92 && m.grade === 'A+'), 'student sees 92% / A+ (auto percentage and grade)');
  ok((await call('GET', `/me/attendance?month=${day.slice(0, 7)}`, S)).status === 200, 'student attendance loads');

  // ---- isolation
  ok((await call('GET', '/students', S)).status === 403, 'student cannot list students (403)');
  ok((await call('POST', '/exams', S, {})).status === 403, 'student cannot create tests (403)');
  ok((await call('GET', `/students/${sid}`, S)).status === 403, 'student cannot use teacher student endpoint (403)');
  ok((await call('GET', '/me/dashboard', T)).status === 403, 'teacher token cannot use student self-service API');
  ok((await call('GET', '/me/dashboard')).status === 401, 'no token returns 401');

  const other = await login('arun', 'Student@123');
  if (other.status === 200) {
    const hwOther = await call('GET', `/me/homework/${hwId}`, other.data.token);
    ok(hwOther.status === 404, "another student cannot open someone else's homework (404)");
    ok(!(await call('GET', '/me/marks', other.data.token)).data.data.trend.some((m) => m.examId === examId), "another student's marks do not include this test");
  }

  const pageIds = [];
  for (let i = 0; i < 25; i++) {
    const student = await call('POST', '/students', T, { fullName: `Page Check ${run} ${String(i).padStart(2, '0')}`, admissionNumber: `PG${run}${String(i).padStart(2, '0')}`, username: `page${run}${String(i).padStart(2, '0')}`, password: 'Temp@12345', standardId: std.id, subjectIds: [] });
    ok(student.status === 201, `pagination smoke creates student ${i + 1}`);
    pageIds.push(student.data.data.id);
  }
  const page1 = await call('GET', `/students?standardId=${std.id}&search=Page%20Check%20${run}&page=1&pageSize=10`, T);
  const page2 = await call('GET', `/students?standardId=${std.id}&search=Page%20Check%20${run}&page=2&pageSize=10`, T);
  const page3 = await call('GET', `/students?standardId=${std.id}&search=Page%20Check%20${run}&page=3&pageSize=10`, T);
  const idsAcrossPages = [...page1.data.data, ...page2.data.data, ...page3.data.data].map((s) => s.id);
  ok(page1.data.data.length === 10 && page2.data.data.length === 10 && page3.data.data.length === 5, 'student pagination returns 10, 10, then 5 rows');
  ok(new Set(idsAcrossPages).size === 25, 'student pages contain no duplicate rows');
  ok(page1.data.meta.total === 25 && page3.data.meta.pages === 3, 'search and filters report matching pagination totals');
  ok((await call('GET', `/students?page=0&pageSize=51`, T)).status === 400, 'invalid pagination values return 400');
  for (const id of pageIds) await call('DELETE', `/students/${id}`, T);

  const twinIds = [];
  for (const suffix of ['A', 'B']) {
    const twin = await call('POST', '/students', T, { fullName: `Tie Student ${suffix}`, admissionNumber: `ST${run}${suffix}`, username: `tie${run}${suffix.toLowerCase()}`, password: 'Temp@12345', standardId: std.id, subjectIds: [] });
    ok(twin.status === 201, `tie test creates student ${suffix}`);
    twinIds.push(twin.data.data.id);
    ok((await call('POST', `/game/students/${twin.data.data.id}/bonus`, T, { reason: 'Leaderboard tie check', points: 77 })).status === 201, `teacher can award bonus to student ${suffix}`);
  }
  const tied = await call('GET', `/game/leaderboard?standardId=${std.id}`, T);
  const tiedRows = twinIds.map((id) => tied.data.data.find((row) => row.id === id));
  ok(tiedRows[0].rank === tiedRows[1].rank, 'equal earned points receive the same rank');
  for (const id of twinIds) await call('DELETE', `/students/${id}`, T);

  // cleanup
  await call('DELETE', `/homework/${hwId}`, T); await call('DELETE', `/exams/${examId}`, T);
  await call('DELETE', `/schedule/${sessionId}`, T); await call('DELETE', `/students/${sid}`, T);
  console.log(`\nAll ${passed} checks passed.`);
})().catch((e) => { console.error(e); process.exit(1); });
