import { z } from 'zod';

export const DEFAULT_PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 100;

/** Query-string fields shared by every list endpoint. */
export const paginationQuery = {
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(DEFAULT_PAGE_SIZE),
};

/**
 * Runs a paginated knex query. `baseQuery` must already carry its filters but no ordering,
 * limit or offset; `orderBy` is applied to the page query only.
 */
export async function paginate(baseQuery, { page, pageSize }, { orderBy, map = (row) => row }) {
  const countRow = await baseQuery.clone().clearSelect().clearOrder().count({ total: '*' }).first();
  const total = Number(countRow?.total ?? 0);
  const rows = await baseQuery
    .clone()
    .orderBy(orderBy)
    .limit(pageSize)
    .offset((page - 1) * pageSize);
  return {
    items: rows.map(map),
    meta: { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) },
  };
}
