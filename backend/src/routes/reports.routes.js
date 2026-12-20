const express = require('express');
const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');
const { asyncHandler } = require('../middleware/common');
const { authenticate, authorize } = require('../middleware/auth');
const { buildStudentReport } = require('../utils/studentReport');
const { readPagination, paginate } = require('../utils/paginate');

const router = express.Router();
router.use(authenticate, authorize('TEACHER'));

router.get(
  '/students/:id',
  asyncHandler(async (req, res) => {
    const { page, pageSize } = readPagination(req.query);
    const report = await buildStudentReport(req.params.id, { page, pageSize });
    if (!report) throw new ApiError(404, 'Student not found');
    res.json({ data: report });
  })
);

// Class-wide overview used by the Reports page table: one line per student.
router.get(
  '/overview',
  asyncHandler(async (req, res) => {
    const { page, pageSize } = readPagination(req.query);
    const students = await paginate({ prisma, model: 'student', where: { status: 'ACTIVE', ...(req.query.standardId ? { standardId: String(req.query.standardId) } : {}) }, select: { id: true, profileImageUrl: true }, orderBy: [{ standard: { grade: 'asc' } }, { fullName: 'asc' }], page, pageSize });
    const reports = await Promise.all(students.data.map((s) => buildStudentReport(s.id)));
    res.json({ ...students,
      data: reports.map((r) => ({
        studentId: r.student.id, fullName: r.student.fullName, profileImageUrl: r.student.profileImageUrl, standard: r.student.standard,
        attendance: r.attendance.percentage, homework: r.homework.completionPct, marks: r.marks.average,
      })),
    });
  })
);

module.exports = router;
