import type { NextFunction, Request, Response } from "express";
import { readPageRequest } from "../lib/pagination";
import { isOneOf, readText } from "../lib/validate";
import { BOOKING_STATUSES, changeBookingStatus, countBookingsPerStatus, listBookings } from "../services/bookings.service";
import { fail, ok } from "../utils/response";
import { bookingStatusSchema } from "../validations/bookings";
import { parseBody } from "../validations/common";

function isPrismaNotFound(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && (error as { code: unknown }).code === "P2025";
}

// GET /api/bookings?q=smpn&status=pending&page=1&limit=10   (all optional)
export async function getBookings(req: Request, res: Response, next: NextFunction) {
  try {
    const status = isOneOf(req.query.status, BOOKING_STATUSES) ? req.query.status : undefined;
    const { items, meta } = await listBookings({ query: readText(req.query.q), status }, readPageRequest(req));
    return ok(res, items, { meta });
  } catch (error) {
    return next(error);
  }
}

// GET /api/bookings/counts   the number behind every status tab
export async function getBookingCounts(_req: Request, res: Response, next: NextFunction) {
  try {
    return ok(res, await countBookingsPerStatus());
  } catch (error) {
    return next(error);
  }
}

export async function updateBookingStatus(req: Request, res: Response, next: NextFunction) {
  try {
    const parsed = parseBody(bookingStatusSchema, req.body);
    if (!parsed.ok) return fail(res, 400, parsed.message);

    const updated = await changeBookingStatus(readText(req.params.id), parsed.data.status);
    return ok(res, updated, { message: "Status booking berhasil diperbarui." });
  } catch (error) {
    if (isPrismaNotFound(error)) {
      return fail(res, 404, "Booking tidak ditemukan.");
    }
    return next(error);
  }
}
