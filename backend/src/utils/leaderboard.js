async function leaderboardPage(prisma, standardId, page, pageSize) {
  const where = { standardId, status: 'ACTIVE' };
  return prisma.$transaction(async (tx) => {
    const total = await tx.student.count({ where });
    const pages = Math.ceil(total / pageSize);
    const currentPage = Math.min(page, Math.max(1, pages));
    if (!total) return { data: [], meta: { total: 0, page: 1, pageSize, pages: 0 } };
    const offset = (currentPage - 1) * pageSize;
    const rows = await tx.$queryRaw`
      WITH score AS (
        SELECT s.id, COALESCE(SUM(pe.points) FILTER (WHERE pe.points > 0 AND pe.source <> 'PURCHASE'), 0)::int AS earned
        FROM students s
        LEFT JOIN point_events pe ON pe.student_id = s.id
        WHERE s.standard_id = ${standardId} AND s.status = 'ACTIVE'
        GROUP BY s.id
      ), ranked AS (
        SELECT id, earned, RANK() OVER (ORDER BY earned DESC)::int AS rank FROM score
      )
      SELECT ranked.id, ranked.earned, ranked.rank
      FROM ranked JOIN students s ON s.id = ranked.id
      ORDER BY ranked.earned DESC, s.full_name ASC, s.id ASC
      OFFSET ${offset} LIMIT ${pageSize}
    `;
    const students = await tx.student.findMany({ where: { id: { in: rows.map((r) => r.id) } }, select: { id: true, fullName: true, profileImageUrl: true, avatar: { include: { equippedHat: true, equippedOutfit: true, equippedShoes: true } } } });
    const byId = new Map(students.map((s) => [s.id, s]));
    return { data: rows.map((r) => ({ ...byId.get(r.id), earned: Number(r.earned), rank: Number(r.rank) })), meta: { total, page: currentPage, pageSize, pages } };
  });
}

module.exports = { leaderboardPage };
