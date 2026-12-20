// Shared scoping rules: which students belong to a class, and which classes belong to a student.

const studentsForSessionWhere = (session) => ({
  standardId: session.standardId,
  status: 'ACTIVE',
  ...(session.batchId ? { enrollments: { some: { batchId: session.batchId, leftAt: null } } } : {}),
});

const sessionsForStudentWhere = (student, enrolledBatchIds) => ({
  OR: [
    { standardId: student.standardId, batchId: null },
    ...(enrolledBatchIds.length ? [{ batchId: { in: enrolledBatchIds } }] : []),
  ],
});

module.exports = { studentsForSessionWhere, sessionsForStudentWhere };
