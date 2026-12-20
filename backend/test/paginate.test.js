const test = require('node:test');
const assert = require('node:assert/strict');
const { paginate, readPagination, stableOrder } = require('../src/utils/paginate');

function fakePrisma(total, rows = []) {
  const calls = {};
  return {
    calls,
    $transaction: (fn) => fn({
      student: {
        count: async ({ where }) => { calls.where = where; return total; },
        findMany: async (args) => { calls.args = args; return rows; },
      },
    }),
  };
}

test('pagination defaults to ten and rejects invalid bounds', () => {
  assert.deepEqual(readPagination({}), { page: 1, pageSize: 10 });
  assert.deepEqual(readPagination({ page: '2', pageSize: '50' }), { page: 2, pageSize: 50 });
  for (const query of [{ page: '0' }, { page: '-1' }, { pageSize: '0' }, { pageSize: '51' }, { page: 'abc' }]) {
    assert.throws(() => readPagination(query), { status: 400 });
  }
});

test('zero rows returns empty data and zero pages without querying a page', async () => {
  const prisma = fakePrisma(0);
  assert.deepEqual(await paginate({ prisma, model: 'student', page: 4 }), { data: [], meta: { total: 0, page: 1, pageSize: 10, pages: 0 } });
});

test('page beyond the end clamps to the last page and takes only its rows', async () => {
  const prisma = fakePrisma(25, ['last-five']);
  const result = await paginate({ prisma, model: 'student', page: 9, pageSize: 10 });
  assert.deepEqual(result, { data: ['last-five'], meta: { total: 25, page: 3, pageSize: 10, pages: 3 } });
  assert.equal(prisma.calls.args.skip, 20);
  assert.equal(prisma.calls.args.take, 10);
});

test('stable ordering adds a unique id tiebreaker for tied sort keys', () => {
  assert.deepEqual(stableOrder([{ createdAt: 'desc' }]), [{ createdAt: 'desc' }, { id: 'asc' }]);
  assert.deepEqual(stableOrder([{ createdAt: 'desc' }, { id: 'desc' }]), [{ createdAt: 'desc' }, { id: 'desc' }]);
});
