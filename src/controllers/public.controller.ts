// Endpoint publik untuk aplikasi mobile pengunjung (tanpa login admin).
//
//   GET  /api/public/collections        daftar koleksi lengkap
//   GET  /api/public/collections/:id    satu koleksi
//   POST /api/public/bookings           ajukan booking rombongan (status awal: pending)
//   GET  /api/public/bookings?ids=a,b   status booking milik pengunjung (id didapat saat mengajukan)
//   POST /api/public/visits             catat check-in setelah scan QR
//
// Semua balasan memakai format yang sama dengan API admin: { success, data, message? }.
// Sengaja TIDAK ada endpoint ubah/hapus: perubahan data hanya lewat admin yang login.

import type { NextFunction, Request, Response } from "express";
import { config } from "../config";
import { verifyCheckinQr } from "../lib/checkinQr";
import { bodyAsRecord, readText } from "../lib/validate";
import {
  findPublicBookings,
  findPublicCollection,
  listPublicCollectionData,
  recordCheckIn,
  submitPublicBooking,
} from "../services/publicApi.service";
import type { EducationLevel } from "../types";
import { fail, ok } from "../utils/response";
import { parseBody } from "../validations/common";
import { publicBookingSchema, publicVisitSchema } from "../validations/public";

export async function listPublicCollections(_req: Request, res: Response, next: NextFunction) {
  try {
    return ok(res, await listPublicCollectionData());
  } catch (error) {
    return next(error);
  }
}

export async function getPublicCollection(req: Request, res: Response, next: NextFunction) {
  try {
    const raw = readText(req.params.id);
    if (!/^\d+$/.test(raw)) return fail(res, 400, "Id koleksi tidak valid.");
    const row = await findPublicCollection(Number(raw));
    if (!row) return fail(res, 404, "Koleksi tidak ditemukan.");
    return ok(res, row);
  } catch (error) {
    return next(error);
  }
}

export async function createPublicBooking(req: Request, res: Response, next: NextFunction) {
  try {
    const parsed = parseBody(publicBookingSchema, req.body);
    if (!parsed.ok) return fail(res, 400, parsed.message);

    const created = await submitPublicBooking(parsed.data);
    return ok(res, created, { status: 201, message: "Pengajuan booking terkirim." });
  } catch (error) {
    return next(error);
  }
}

export async function listPublicBookings(req: Request, res: Response, next: NextFunction) {
  try {
    const ids = readText(req.query.ids)
      .split(",")
      .map((id) => id.trim())
      .filter((id) => /^bk-[0-9a-f]{12}$/.test(id))
      .slice(0, 50);
    if (ids.length === 0) return ok(res, []);
    return ok(res, await findPublicBookings(ids));
  } catch (error) {
    return next(error);
  }
}

export async function createPublicVisit(req: Request, res: Response, next: NextFunction) {
  try {
    const body = bodyAsRecord(req.body);

    // QR di pintu masuk: bertanda tangan dan hanya berlaku pada hari ini (lihat lib/checkinQr.ts).
    if (body.qrToken !== undefined && body.qrToken !== null && body.qrToken !== "") {
      const qr = verifyCheckinQr(body.qrToken);
      if (!qr.ok) {
        req.log.warn({ event: "checkin_qr_rejected", reason: qr.reason }, "Check-in QR rejected");
        return fail(res, 400, qr.reason === "expired" ? "QR sudah kedaluwarsa. Pindai QR yang dipasang hari ini." : "QR check-in tidak valid.");
      }
    } else if (config.checkinQrRequired) {
      return fail(res, 400, "Pindai QR di pintu masuk museum untuk check-in.");
    }

    // Pengunjung yang sudah login (token Bearer): identitasnya diambil dari akun, bukan dari isian aplikasi,
    // supaya check-in tidak bisa memakai nama orang lain, dan riwayatnya terhubung ke akun.
    const account = req.visitor;
    let identity: { name: string; domicile: string; institution: string | null; educationLevel: EducationLevel };
    if (account) {
      identity = account;
    } else {
      const parsed = parseBody(publicVisitSchema, body);
      if (!parsed.ok) return fail(res, 400, parsed.message);
      identity = parsed.data;
    }

    const visit = await recordCheckIn({
      visitorAccountId: account?.id ?? null,
      visitorName: identity.name,
      domicile: identity.domicile,
      institution: identity.institution || null,
      educationLevel: identity.educationLevel,
    });
    return visit.alreadyRecorded
      ? ok(res, visit, { message: "Kunjungan hari ini sudah tercatat." })
      : ok(res, visit, { status: 201, message: "Kunjungan tercatat." });
  } catch (error) {
    return next(error);
  }
}
