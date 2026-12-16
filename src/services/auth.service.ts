// Business logic of login. Controllers only read the request and send the response; the rules live here.

import bcrypt from "bcryptjs";
import { config } from "../config";
import { logger } from "../lib/logger";
import { RESET_TTL_MINUTES, createResetToken, isResetTokenValid, readResetToken } from "../lib/passwordResetToken";
import {
  findAdminByEmailForLogin,
  findAdminRecord,
  findAdminSecretById,
  replaceAdminPassword,
  touchAdminLastLogin,
} from "../models/adminModel";
import type { User } from "../types";
import { assertMailConfigured, sendPasswordResetEmail } from "./mailer";

type AdminRow = { id: string; name: string; email: string; role: User["role"] };

// Compared against when the email is unknown, so the answer takes as long as for a real account.
const DUMMY_HASH = "$2b$10$TP4gzYxJeAyDaqwgJ724cORAIx2wxakPAVPf5W4eXm7biBTexPqay";

function toUser({ id, name, email, role }: AdminRow): User {
  return { id, name, email, role };
}

export type LoginResult = { ok: true; user: User } | { ok: false; reason: "invalid" | "inactive" };

export async function authenticate(email: string, password: string): Promise<LoginResult> {
  const admin = await findAdminByEmailForLogin(email.trim().toLowerCase());

  const passwordMatches = await bcrypt.compare(password, admin?.passwordHash ?? DUMMY_HASH);
  if (!admin || !passwordMatches) return { ok: false, reason: "invalid" };
  // Only revealed once the password was right, so the answer does not leak which emails are admins.
  if (admin.status !== "active") return { ok: false, reason: "inactive" };

  await touchAdminLastLogin(admin.id);
  return { ok: true, user: toUser(admin) };
}

/** The admin behind a login cookie. Inactive admins return null, so a deactivated account is logged out. */
export async function findAdminById(id: string): Promise<User | null> {
  const admin = await findAdminRecord(id);
  return admin && admin.status === "active" ? toUser(admin) : null;
}

const BCRYPT_COST = 10;

/** Emails a reset link when the address belongs to an active admin. The caller never learns whether it does. */
export async function requestPasswordReset(email: string): Promise<void> {
  // Checked for every address, so "email is not configured" does not reveal who is an admin either.
  assertMailConfigured();

  const admin = await findAdminByEmailForLogin(email.trim().toLowerCase());
  if (!admin || admin.status !== "active") return;

  // After "#": browsers never send that part to a server, so the token stays out of access logs.
  const link = `${config.frontendUrl.replace(/\/+$/, "")}/reset-password#token=${createResetToken(admin.id, admin.passwordHash)}`;
  try {
    await sendPasswordResetEmail(admin.email, admin.name, link, RESET_TTL_MINUTES);
  } catch (error) {
    // Only logged: an error in the answer would tell that this address is an admin.
    logger.error({ err: error, event: "password_reset_mail_failed", userId: admin.id }, "Password reset email failed");
  }
}

/** Sets the new password and returns the admin id, or null when the link is wrong, expired or already used. */
export async function resetPassword(token: string, newPassword: string): Promise<string | null> {
  const payload = readResetToken(token);
  const admin = payload ? await findAdminSecretById(payload.sub) : null;
  if (!admin || admin.status !== "active" || !isResetTokenValid(token, admin.passwordHash)) return null;

  const { count } = await replaceAdminPassword(admin.id, admin.passwordHash, await bcrypt.hash(newPassword, BCRYPT_COST));
  return count === 1 ? admin.id : null;
}
