// Skema untuk endpoint publik yang dipakai aplikasi mobile. Pesannya tampil apa adanya di aplikasi.

import { z } from "zod";
import { isValidEmail } from "../lib/validate";
import { dateOnly, todayInMuseumTimezone } from "../services/dates";
import { EDUCATION_LEVELS, asText, oneOf, optionalText, personName, phone, requiredText } from "./common";

const MIN_PARTICIPANTS = 2;
const MAX_PARTICIPANTS = 500;
const PARTICIPANTS_MESSAGE = `Jumlah peserta harus ${MIN_PARTICIPANTS} sampai ${MAX_PARTICIPANTS}.`;

function isCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = dateOnly(value);
  // 2026-02-31 digeser JavaScript menjadi 3 Maret, jadi hasilnya dibandingkan lagi dengan isian.
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export const publicBookingSchema = z.object({
  institution: requiredText("Nama instansi wajib diisi.", 150, "Nama instansi"),
  contactName: personName("Nama penanggung jawab"),
  phone,
  participants: z.coerce
    .number({ error: PARTICIPANTS_MESSAGE })
    .int(PARTICIPANTS_MESSAGE)
    .min(MIN_PARTICIPANTS, PARTICIPANTS_MESSAGE)
    .max(MAX_PARTICIPANTS, PARTICIPANTS_MESSAGE),
  visitDate: z.preprocess(
    asText,
    z
      .string()
      .refine(isCalendarDate, { error: "Tanggal kunjungan harus berformat YYYY-MM-DD.", abort: true })
      .refine((value) => value >= todayInMuseumTimezone(), "Tanggal kunjungan tidak boleh sudah lewat."),
  ),
  email: optionalText(150, "Email").refine((value) => value === null || isValidEmail(value), "Format email tidak valid."),
  notes: optionalText(1000, "Catatan"),
});

const educationLevel = z.preprocess(
  (value) => value ?? "Umum",
  oneOf(EDUCATION_LEVELS, "Jenjang harus Mahasiswa, Pelajar, atau Umum."),
);

/** Identitas check-in tanpa login. Pengunjung yang login memakai data akunnya. */
export const publicVisitSchema = z.object({
  name: personName("Nama pengunjung"),
  domicile: requiredText("Domisili wajib diisi.", 80, "Domisili"),
  institution: optionalText(150, "Institusi"),
  educationLevel,
});

const visitorEmail = z.preprocess(
  (value) => asText(value).toLowerCase(),
  z.string().max(150, "Format email tidak valid.").refine(isValidEmail, "Format email tidak valid."),
);

export const registerSchema = z.object({
  name: personName("Nama"),
  email: visitorEmail,
  phone,
  domicile: requiredText("Domisili wajib diisi.", 80, "Domisili"),
  institution: optionalText(150, "Institusi"),
  educationLevel,
});

export const visitorLoginSchema = z.object({ email: visitorEmail });

export const verifyOtpSchema = z.object({
  email: visitorEmail,
  code: z.preprocess(asText, z.string().regex(/^\d{6}$/, "Kode harus 6 digit angka.")),
});
