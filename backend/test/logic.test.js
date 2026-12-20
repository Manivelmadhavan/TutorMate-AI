const test = require('node:test');
const assert = require('node:assert');
const { gradeFor, overlaps, withRanks, attendancePct, monthRange, toCsv, endOfDayIST, todayUtc } = require('../src/utils/logic');
const { sessionsForStudentWhere, studentsForSessionWhere } = require('../src/utils/scope');
const { attendancePoints, homeworkPoints, testPoints } = require('../src/utils/points');

test('rewards points follow attendance, homework, and test rules at boundaries', () => {
  assert.strictEqual(attendancePoints('PRESENT'), 10);
  assert.strictEqual(attendancePoints('LATE'), 5);
  assert.strictEqual(attendancePoints('ABSENT'), 0);
  assert.strictEqual(homeworkPoints({ late: false }), 20);
  assert.strictEqual(homeworkPoints({ late: true }), 10);
  assert.strictEqual(homeworkPoints({ late: false, reviewed: true }), 25);
  assert.strictEqual(homeworkPoints({ late: true, reviewed: true, previousReviewed: true }), 10);
  assert.strictEqual(testPoints(89.9), 180);
  assert.strictEqual(testPoints(90), 230);
});

test('grade boundaries', () => {
  const cases = [[100, 'A+'], [90, 'A+'], [89.9, 'A'], [80, 'A'], [70, 'B'], [60, 'C'], [50, 'D'], [35, 'E'], [34.9, 'F'], [0, 'F']];
  for (const [pct, g] of cases) assert.strictEqual(gradeFor(pct), g, `${pct}`);
});

test('class overlap detection', () => {
  assert.ok(overlaps('10:00', '11:00', '10:30', '11:30'));
  assert.ok(overlaps('10:00', '12:00', '10:30', '11:00')); // contained
  assert.ok(overlaps('10:30', '11:30', '10:00', '11:00'));
  assert.ok(!overlaps('10:00', '11:00', '11:00', '12:00')); // back to back is fine
  assert.ok(!overlaps('09:00', '10:00', '17:00', '18:00'));
});

test('ranking shares ties and skips', () => {
  const r = withRanks([{ id: 'a', marksObtained: 95 }, { id: 'b', marksObtained: 90 }, { id: 'c', marksObtained: 90 }, { id: 'd', marksObtained: 80 }]);
  assert.deepStrictEqual(r.map((x) => x.rank), [1, 2, 2, 4]);
});

test('attendance percentage counts late as attended', () => {
  assert.strictEqual(attendancePct([]), null);
  assert.strictEqual(attendancePct([{ status: 'PRESENT' }, { status: 'LATE' }, { status: 'ABSENT' }, { status: 'ABSENT' }]), 50);
});

test('month range and IST due date', () => {
  const { from, to } = monthRange('2026-12');
  assert.strictEqual(from.toISOString(), '2026-12-01T00:00:00.000Z');
  assert.strictEqual(to.toISOString(), '2027-01-01T00:00:00.000Z');
  assert.strictEqual(endOfDayIST('2026-12-25').toISOString(), '2026-12-25T18:29:59.000Z');
  assert.strictEqual(todayUtc().getUTCHours(), 0);
});

test('csv escaping', () => {
  assert.strictEqual(toCsv(['a', 'b'], [['x, y', 'say "hi"']]), 'a,b\n"x, y","say ""hi"""');
});

test('scoping: student sees own standard and enrolled batches only', () => {
  const w = sessionsForStudentWhere({ standardId: 's8' }, ['b1']);
  assert.deepStrictEqual(w.OR[0], { standardId: 's8', batchId: null });
  assert.deepStrictEqual(w.OR[1], { batchId: { in: ['b1'] } });
  assert.strictEqual(sessionsForStudentWhere({ standardId: 's8' }, []).OR.length, 1);
  assert.deepStrictEqual(studentsForSessionWhere({ standardId: 's8', batchId: null }), { standardId: 's8', status: 'ACTIVE' });
});
