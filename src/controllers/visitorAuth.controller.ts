// Endpoint auth pengunjung untuk aplikasi mobile. Controller hanya membaca dan memeriksa input lalu memanggil service.
//
//   POST /api/public/auth/register     { name, email, phone, domicile, institution?, educationLevel }  -> kirim OTP
//   POST /api/public/auth/login        { email }                                                       -> kirim OTP
//   POST /api/public/auth/verify-otp   { email, code }                                                 -> { token, expiresAt, account }
//   GET  /api/public/auth/me           (Authorization: Bearer <token>)                                 -> { account }

import type { NextFunction, Request, Response } from "express";
import {
  OTP_RESEND_SECONDS,
  OTP_TTL_SECONDS,
  VisitorAuthError,
  loginVisitor,
  registerVisitor,
  verifyVisitorOtp,
  type OtpIssued,
} from "../services/visitorAuth.service";
import { MailError } from "../services/mailer";
import { fail, ok } from "../utils/response";
import { parseBody } from "../validations/common";
import { registerSchema, verifyOtpSchema, visitorLoginSchema } from "../validations/public";

/** Error yang memang untuk pengunjung dibalas apa adanya; error lain diteruskan ke errorHandler (500, detail hanya di log). */
function handleError(res: Response, next: NextFunction, error: unknown) {
  if (error instanceof VisitorAuthError || error instanceof MailError) return fail(res, error.status, error.message);
  return next(error);
}

function otpResponse(email: string, issued: OtpIssued) {
  return {
    email,
    otpSent: true,
    expiresInSeconds: OTP_TTL_SECONDS,
    resendAfterSeconds: OTP_RESEND_SECONDS,
    // Hanya ada di development (OTP_DEV_ECHO); di production tidak pernah dikirim.
    ...(issued.devCode ? { devCode: issued.devCode } : {}),
  };
}

export async function register(req: Request, res: Response, next: NextFunction) {
  try {
    const parsed = parseBody(registerSchema, req.body);
    if (!parsed.ok) return fail(res, 400, parsed.message);

    const issued = await registerVisitor(parsed.data);
    return ok(res, otpResponse(parsed.data.email, issued), { status: 201, message: "Kode verifikasi dikirim ke email kamu." });
  } catch (error) {
    return handleError(res, next, error);
  }
}

export async function login(req: Request, res: Response, next: NextFunction) {
  try {
    const parsed = parseBody(visitorLoginSchema, req.body);
    if (!parsed.ok) return fail(res, 400, parsed.message);

    const issued = await loginVisitor(parsed.data.email);
    // Jawabannya sama untuk email yang terdaftar maupun tidak, supaya orang tidak bisa menebak siapa saja yang terdaftar.
    return ok(res, otpResponse(parsed.data.email, issued), { message: "Jika email terdaftar, kode masuk sudah dikirim." });
  } catch (error) {
    return handleError(res, next, error);
  }
}

export async function verifyOtp(req: Request, res: Response, next: NextFunction) {
  try {
    const parsed = parseBody(verifyOtpSchema, req.body);
    if (!parsed.ok) return fail(res, 400, parsed.message);

    const result = await verifyVisitorOtp(parsed.data.email, parsed.data.code);
    req.log.info({ event: "visitor_login", visitorId: result.account.id }, "Visitor logged in");
    return ok(res, result, { message: "Berhasil masuk." });
  } catch (error) {
    if (error instanceof VisitorAuthError) {
      req.log.warn({ event: "visitor_otp_failed", status: error.status }, "Visitor OTP failed");
    }
    return handleError(res, next, error);
  }
}

export function me(req: Request, res: Response) {
  return ok(res, { account: req.visitor });
}
