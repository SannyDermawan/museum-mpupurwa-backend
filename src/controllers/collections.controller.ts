import type { NextFunction, Request, Response } from "express";
import { readPageRequest } from "../lib/pagination";
import { readText } from "../lib/validate";
import {
  createCollection,
  deleteCollection,
  getCollectionById,
  listCollections,
  updateCollection,
} from "../services/collections.service";
import { fail, ok } from "../utils/response";
import { collectionSchema } from "../validations/collections";
import { parseBody } from "../validations/common";

function parsePositiveId(raw: unknown): number | null {
  const text = readText(raw);
  if (!/^\d+$/.test(text)) return null;
  const num = Number(text);
  return Number.isSafeInteger(num) && num > 0 ? num : null;
}

// GET /api/collections?q=ganesha&page=1&limit=10   (all optional)
export async function getCollections(req: Request, res: Response, next: NextFunction) {
  try {
    const q = typeof req.query.q === "string" ? req.query.q : undefined;
    const { items, meta } = await listCollections(q, readPageRequest(req));
    return ok(res, items, { meta });
  } catch (error) {
    return next(error);
  }
}

export async function getCollectionDetail(req: Request, res: Response, next: NextFunction) {
  try {
    const id = parsePositiveId(req.params.id);
    if (!id) return fail(res, 404, "Koleksi tidak ditemukan.");

    const item = await getCollectionById(id);
    if (!item) return fail(res, 404, "Koleksi tidak ditemukan.");

    return ok(res, item);
  } catch (error) {
    return next(error);
  }
}

export async function postCollection(req: Request, res: Response, next: NextFunction) {
  try {
    const parsed = parseBody(collectionSchema, req.body);
    if (!parsed.ok) return fail(res, 400, parsed.message);

    const created = await createCollection(parsed.data);
    return ok(res, created, { status: 201, message: "Koleksi berhasil ditambahkan." });
  } catch (error) {
    return next(error);
  }
}

export async function patchCollection(req: Request, res: Response, next: NextFunction) {
  try {
    const id = parsePositiveId(req.params.id);
    if (!id) return fail(res, 404, "Koleksi tidak ditemukan.");

    const parsed = parseBody(collectionSchema, req.body);
    if (!parsed.ok) return fail(res, 400, parsed.message);

    const updated = await updateCollection(id, parsed.data);
    if (!updated) return fail(res, 404, "Koleksi tidak ditemukan.");

    return ok(res, updated, { message: "Koleksi berhasil diperbarui." });
  } catch (error) {
    return next(error);
  }
}

export async function removeCollection(req: Request, res: Response, next: NextFunction) {
  try {
    const id = parsePositiveId(req.params.id);
    if (!id) return fail(res, 404, "Koleksi tidak ditemukan.");

    const deleted = await deleteCollection(id);
    if (!deleted) return fail(res, 404, "Koleksi tidak ditemukan.");

    return ok(res, { id }, { message: "Koleksi berhasil dihapus." });
  } catch (error) {
    return next(error);
  }
}
