const rules = require('../config/points');

const attendancePoints = (status) => rules.attendance[status] ?? 0;
const homeworkPoints = ({ late = false, reviewed = false, previousReviewed = false } = {}) =>
  (late ? rules.homework.LATE : rules.homework.ON_TIME) + (reviewed && !previousReviewed ? rules.homework.REVIEWED_BONUS : 0);
const testPoints = (percentage) => Math.round(percentage * rules.test.MULTIPLIER) + (percentage >= rules.test.HIGH_SCORE_THRESHOLD ? rules.test.HIGH_SCORE_BONUS : 0);

async function setEvent(tx, { studentId, standardId, source, sourceId, points }) {
  const where = { studentId_source_sourceId: { studentId, source, sourceId } };
  if (points <= 0) return tx.pointEvent.deleteMany({ where: { studentId, source, sourceId } });
  return tx.pointEvent.upsert({ where, update: { standardId, points }, create: { studentId, standardId, source, sourceId, points } });
}

module.exports = { attendancePoints, homeworkPoints, testPoints, setEvent };
