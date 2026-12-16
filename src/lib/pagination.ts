// Pagination of the list endpoints: ?page=2&limit=10 becomes LIMIT/OFFSET in the query, and the answer carries `meta`.

import type { Request } from "express";
import type { PageMeta } from "../types";

export const DEFAULT_PAGE_SIZE = 10;
/** Nobody can ask for the whole table in one page. */
export const MAX_PAGE_SIZE = 100;

export type PageRequest = { page: number; limit: number };

function positiveInt(value: unknown): number | null {
  if (typeof value !== "string" || !/^\d{1,6}$/.test(value)) return null;
  const number = Number(value);
  return number > 0 ? number : null;
}

/** Without ?page the endpoint answers the complete list (the notification bell and older clients use that), so this is null. */
export function readPageRequest(req: Request): PageRequest | null {
  if (req.query.page === undefined) return null;
  return {
    page: positiveInt(req.query.page) ?? 1,
    limit: Math.min(positiveInt(req.query.limit) ?? DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE),
  };
}

/**
 * Turns the total number of rows into `skip`/`take` for Prisma plus the `meta` of the answer.
 * A page past the end (the last row of the last page was just deleted) becomes the last page.
 */
export function paginate(total: number, request: PageRequest | null): { skip?: number; take?: number; meta: PageMeta } {
  if (!request) return { meta: { page: 1, limit: total, total, totalPages: 1 } };
  const totalPages = Math.max(1, Math.ceil(total / request.limit));
  const page = Math.min(request.page, totalPages);
  return {
    skip: (page - 1) * request.limit,
    take: request.limit,
    meta: { page, limit: request.limit, total, totalPages },
  };
}
