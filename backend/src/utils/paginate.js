const { z } = require('zod');
const { DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE } = require('../config/pagination');
const ApiError = require('./ApiError');

const querySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(DEFAULT_PAGE_SIZE),
});

function readPagination(query = {}) {
  const result = querySchema.safeParse(query);
  if (!result.success) throw new ApiError(400, 'Invalid pagination. Page must be at least 1 and pageSize must be between 1 and 50.');
  return result.data;
}

function stableOrder(orderBy) {
  const list = Array.isArray(orderBy) ? [...orderBy] : [orderBy || { createdAt: 'desc' }];
  if (!list.some((item) => item && Object.hasOwn(item, 'id'))) list.push({ id: 'asc' });
  return list;
}

async function paginate({ prisma, model, where = {}, orderBy, include, select, page = 1, pageSize = DEFAULT_PAGE_SIZE, ...options }) {
  const normalizedOrder = stableOrder(orderBy);
  return prisma.$transaction(async (tx) => {
    const total = await tx[model].count({ where });
    const pages = Math.ceil(total / pageSize);
    const currentPage = Math.min(page, Math.max(1, pages));
    const data = total === 0 ? [] : await tx[model].findMany({
      where, orderBy: normalizedOrder, skip: (currentPage - 1) * pageSize, take: pageSize,
      ...(include ? { include } : {}), ...(select ? { select } : {}), ...options,
    });
    return { data, meta: { total, page: currentPage, pageSize, pages } };
  });
}

module.exports = { readPagination, paginate, stableOrder };
