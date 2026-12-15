import type { PaginationMeta } from '../types/api.js';

export interface ParsedListQuery {
  page: number;
  pageSize: number;
  skip: number;
  sort: Record<string, 1 | -1>;
  search?: string;
}

export function parseListQuery(
  query: Record<string, unknown>,
  allowedSortFields: string[],
  defaultSortField = 'createdAt'
): ParsedListQuery {
  const rawPage = Number(query.page ?? 1);
  const rawPageSize = Number(query.pageSize ?? 20);
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;
  const pageSize =
    Number.isFinite(rawPageSize) && rawPageSize >= 1 ? Math.min(100, Math.floor(rawPageSize)) : 20;
  const skip = (page - 1) * pageSize;

  const sortBy = typeof query.sortBy === 'string' && allowedSortFields.includes(query.sortBy)
    ? query.sortBy
    : defaultSortField;
  const sortOrder: 1 | -1 = query.sortOrder === 'asc' ? 1 : -1;
  const search = typeof query.search === 'string' && query.search.trim() ? query.search.trim() : undefined;

  return {
    page,
    pageSize,
    skip,
    sort: { [sortBy]: sortOrder },
    search,
  };
}

export function buildPaginationMeta(total: number, page: number, pageSize: number): PaginationMeta {
  return {
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}
