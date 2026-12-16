// Controllers of the account management module: read the request, validate it, call the service, send the response.
// No database queries and no business rules here: those live in services/accounts.service.ts.

import type { Request, Response } from "express";
import { readPageRequest } from "../lib/pagination";
import {
  AccountError,
  createAdminAccount,
  deleteAdminAccount,
  deleteVisitorAccount,
  listAdminAccounts,
  listVisitorAccounts,
  updateAdminAccount,
  updateVisitorAccount,
} from "../services/accounts.service";
import { fail, ok } from "../utils/response";
import { createAdminSchema, updateAdminSchema, updateVisitorSchema } from "../validations/accounts";
import { parseBody } from "../validations/common";

function queryParam(req: Request): string | undefined {
  return typeof req.query.q === "string" ? req.query.q : undefined;
}

/** The id from the URL. Express 5 types it as a string. */
function idParam(req: Request): string {
  return String(req.params.id);
}

/** The logged-in admin. requireAuth runs before every account route, so this is only a safety net for the types. */
function actorId(req: Request): string {
  if (!req.user) throw new AccountError(400, "Silakan masuk terlebih dahulu.");
  return req.user.id;
}

/** A rule of the module was broken -> answer with its status. Anything else is a real error and goes to the error handler (500). */
function handleError(res: Response, error: unknown) {
  if (error instanceof AccountError) return fail(res, error.status, error.message);
  throw error;
}

// ---------- Visitor accounts ----------

// GET /api/accounts/visitors?q=amanda&verified=true&page=1&limit=10   (all optional)
export async function getVisitorAccounts(req: Request, res: Response) {
  const verified = req.query.verified === "true" ? true : req.query.verified === "false" ? false : undefined;
  const { items, meta } = await listVisitorAccounts({ query: queryParam(req), verified }, readPageRequest(req));
  return ok(res, { visitors: items }, { meta });
}

// PATCH /api/accounts/visitors/:id   body: { name, domicile, institution, educationLevel }
export async function patchVisitorAccount(req: Request, res: Response) {
  const parsed = parseBody(updateVisitorSchema, req.body);
  if (!parsed.ok) return fail(res, 400, parsed.message);

  try {
    const updated = await updateVisitorAccount(idParam(req), parsed.data);
    return ok(res, updated, { message: "Perubahan akun berhasil disimpan." });
  } catch (error) {
    return handleError(res, error);
  }
}

// DELETE /api/accounts/visitors/:id
export async function removeVisitorAccount(req: Request, res: Response) {
  try {
    await deleteVisitorAccount(idParam(req));
    return ok(res, null, { message: "Akun pengunjung berhasil dihapus." });
  } catch (error) {
    return handleError(res, error);
  }
}

// ---------- Admin accounts ----------

// GET /api/accounts/admins?q=dewi   (q is optional)
export async function getAdminAccounts(req: Request, res: Response) {
  return ok(res, { admins: await listAdminAccounts(queryParam(req)) });
}

// POST /api/accounts/admins   body: { name, email, role, temporaryPassword }
export async function postAdminAccount(req: Request, res: Response) {
  const parsed = parseBody(createAdminSchema, req.body);
  if (!parsed.ok) return fail(res, 400, parsed.message);

  try {
    const created = await createAdminAccount(parsed.data);
    return ok(res, created, { status: 201, message: "Akun admin berhasil dibuat." });
  } catch (error) {
    return handleError(res, error);
  }
}

// PATCH /api/accounts/admins/:id   body: { name, role, status }
export async function patchAdminAccount(req: Request, res: Response) {
  const parsed = parseBody(updateAdminSchema, req.body);
  if (!parsed.ok) return fail(res, 400, parsed.message);

  try {
    const updated = await updateAdminAccount(actorId(req), idParam(req), parsed.data);
    return ok(res, updated, { message: "Perubahan akun berhasil disimpan." });
  } catch (error) {
    return handleError(res, error);
  }
}

// DELETE /api/accounts/admins/:id
export async function removeAdminAccount(req: Request, res: Response) {
  try {
    await deleteAdminAccount(actorId(req), idParam(req));
    return ok(res, null, { message: "Akun admin berhasil dihapus." });
  } catch (error) {
    return handleError(res, error);
  }
}
