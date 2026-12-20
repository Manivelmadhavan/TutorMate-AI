const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();
const READ_OPERATIONS = new Set(['findUnique', 'findUniqueOrThrow', 'findFirst', 'findFirstOrThrow', 'findMany', 'count', 'aggregate', 'groupBy']);
const RETRY_CODES = new Set(['P1001', 'P1002', 'P1017', 'P2024']);
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

prisma.$use(async (params, next) => {
  const attempts = READ_OPERATIONS.has(params.action) ? 3 : 1;
  for (let attempt = 0; ; attempt++) {
    try { return await next(params); }
    catch (error) {
      if (attempt + 1 >= attempts || !RETRY_CODES.has(error.code)) throw error;
      await pause(350 * (attempt + 1));
    }
  }
});

module.exports = prisma;
