import type { Request, Response } from "express";
import { authenticate, requestPasswordReset, resetPassword as applyPasswordReset } from "../services/auth.service";
import { MailError } from "../services/mailer";
import { maskEmail } from "../lib/logger";
import { fail, ok } from "../utils/response";
import { clearSessionCookie, createSessionToken, setSessionCookie } from "../utils/session";
import { forgotPasswordSchema, loginSchema, resetPasswordSchema } from "../validations/auth";
import { parseBody } from "../validations/common";

// POST /api/auth/login   body: { email, password, remember? }
export async function login(req: Request, res: Response) {
  const parsed = parseBody(loginSchema, req.body);
  if (!parsed.ok) return fail(res, 400, parsed.message);
  const { email, password, remember } = parsed.data;

  const result = await authenticate(email, password);
  if (!result.ok) {
    // Security event: lets someone spot password guessing. The email is masked and the password is never logged.
    req.log.warn({ event: "login_failed", reason: result.reason, email: maskEmail(email) }, "Login failed");
    return result.reason === "inactive"
      ? fail(res, 403, "Akun kamu dinonaktifkan. Hubungi Super Admin.")
      : fail(res, 401, "Email atau kata sandi salah.");
  }

  req.log.info({ event: "login_success", userId: result.user.id, role: result.user.role }, "Login success");
  setSessionCookie(req, res, createSessionToken(result.user.id, remember), remember);
  return ok(res, { user: result.user }, { message: "Berhasil masuk." });
}

// POST /api/auth/logout
export function logout(req: Request, res: Response) {
  clearSessionCookie(req, res);
  return ok(res, null, { message: "Berhasil keluar." });
}

// GET /api/auth/me   (needs login) the admin behind the cookie, so the frontend can restore the session.
export function me(req: Request, res: Response) {
  return ok(res, { user: req.user });
}

// POST /api/auth/forgot-password   body: { email }
// The answer is the same for every well-formed address, so the endpoint does not reveal which emails belong to admins.
export async function forgotPassword(req: Request, res: Response) {
  const parsed = parseBody(forgotPasswordSchema, req.body);
  if (!parsed.ok) return fail(res, 400, parsed.message);

  try {
    await requestPasswordReset(parsed.data.email);
  } catch (error) {
    if (error instanceof MailError) return fail(res, error.status, error.message);
    throw error;
  }
  return ok(res, null, {
    message:
      "Jika email itu terdaftar sebagai admin, tautan atur ulang sudah dikirim. Cek kotak masuk dan folder spam. Tautannya berlaku 30 menit.",
  });
}

// POST /api/auth/reset-password   body: { token, password }   (the token comes from the link in the email)
export async function resetPassword(req: Request, res: Response) {
  const parsed = parseBody(resetPasswordSchema, req.body);
  if (!parsed.ok) return fail(res, 400, parsed.message);

  const adminId = await applyPasswordReset(parsed.data.token, parsed.data.password);
  if (!adminId) {
    req.log.warn({ event: "password_reset_rejected" }, "Password reset link rejected");
    return fail(res, 400, "Tautan sudah tidak berlaku. Minta tautan baru di halaman lupa kata sandi.");
  }
  req.log.info({ event: "password_reset", userId: adminId }, "Password reset");
  return ok(res, null, { message: "Kata sandi berhasil diubah. Silakan masuk." });
}
