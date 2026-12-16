// Mengirim email: kode OTP pengunjung dan tautan atur ulang kata sandi admin.
//
//  - RESEND_API_KEY diisi : kirim sungguhan lewat Resend (https://resend.com), dari alamat MAIL_FROM.
//  - kosong, development  : isinya dicatat di log server (dan, jika OTP_DEV_ECHO, ikut dibalas ke aplikasi) supaya bisa diuji.
//  - kosong, production   : gagal dengan 503. Tidak pernah mengirim kode lewat respons API di production.

import { config } from "../config";
import { logger } from "../lib/logger";

export class MailError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
    this.name = "MailError";
  }
}

export type OtpDelivery = { delivered: boolean };

/** Melempar 503 bila server production belum punya kunci Resend. */
export function assertMailConfigured(): void {
  if (!config.resendApiKey && config.isProduction) throw new MailError(503, "Pengiriman email belum dikonfigurasi di server.");
}

async function sendMail(to: string, subject: string, text: string): Promise<void> {
  let response: Response;
  try {
    response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${config.resendApiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: config.mailFrom, to: [to], subject, text }),
      signal: AbortSignal.timeout(10_000),
    });
  } catch (error) {
    logger.error({ err: error }, "Pengiriman email gagal (jaringan)");
    throw new MailError(502, "Gagal mengirim email. Coba lagi beberapa saat lagi.");
  }

  if (!response.ok) {
    // Isi balasan Resend dicatat (tanpa isi email), tidak dikirim ke pengguna.
    logger.error({ status: response.status, body: (await response.text()).slice(0, 300) }, "Resend menolak email");
    throw new MailError(502, "Gagal mengirim email. Coba lagi beberapa saat lagi.");
  }
}

export async function sendOtpEmail(to: string, name: string, code: string, ttlMinutes: number): Promise<OtpDelivery> {
  assertMailConfigured();
  if (!config.resendApiKey) {
    logger.info({ event: "otp_dev", to, code }, "OTP (development, email tidak dikirim)");
    return { delivered: false };
  }
  await sendMail(
    to,
    `Kode masuk Museum Mpu Purwa: ${code}`,
    `Halo ${name},\n\nKode masukmu: ${code}\nBerlaku ${ttlMinutes} menit. Jangan berikan kode ini kepada siapa pun.\n\nJika kamu tidak meminta kode ini, abaikan email ini.\n\nMuseum Mpu Purwa`,
  );
  return { delivered: true };
}

export async function sendPasswordResetEmail(to: string, name: string, link: string, ttlMinutes: number): Promise<void> {
  assertMailConfigured();
  if (!config.resendApiKey) {
    logger.info({ event: "password_reset_dev", to, link }, "Tautan atur ulang (development, email tidak dikirim)");
    return;
  }
  await sendMail(
    to,
    "Atur ulang kata sandi admin Museum Mpu Purwa",
    `Halo ${name},\n\nBuka tautan ini untuk membuat kata sandi baru:\n${link}\n\nBerlaku ${ttlMinutes} menit dan hanya bisa dipakai sekali.\n\nJika kamu tidak memintanya, abaikan email ini. Kata sandimu tidak berubah.\n\nMuseum Mpu Purwa`,
  );
}
