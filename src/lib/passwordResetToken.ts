// Token in the "reset password" link. Nothing is stored in the database: the token is signed, and the CURRENT password
// hash is part of the signature. Once the password changes the signature no longer matches, so a link works only once.
// It expires after 30 minutes.

import { createHmac, timingSafeEqual } from "node:crypto";
import { config } from "../config";

export const RESET_TTL_MINUTES = 30;

type ResetPayload = { sub: string; exp: number };

function sign(body: string, passwordHash: string): string {
  // Its own key, so a login cookie or a visitor token can never be used as a reset token.
  const key = createHmac("sha256", config.sessionSecret).update("password-reset-v1").digest();
  return createHmac("sha256", key).update(`${body}.${passwordHash}`).digest("base64url");
}

export function createResetToken(adminId: string, passwordHash: string): string {
  const payload: ResetPayload = { sub: adminId, exp: Math.floor(Date.now() / 1000) + RESET_TTL_MINUTES * 60 };
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${body}.${sign(body, passwordHash)}`;
}

/** The content of the token, NOT yet trusted: call isResetTokenValid with that admin's password hash next. */
export function readResetToken(token: string): ResetPayload | null {
  try {
    const payload = JSON.parse(Buffer.from(token.split(".")[0] ?? "", "base64url").toString()) as ResetPayload;
    return typeof payload?.sub === "string" && typeof payload.exp === "number" ? payload : null;
  } catch {
    return null;
  }
}

export function isResetTokenValid(token: string, passwordHash: string): boolean {
  const payload = readResetToken(token);
  const [body, signature, ...rest] = token.split(".");
  if (!payload || !body || !signature || rest.length > 0) return false;
  const expected = Buffer.from(sign(body, passwordHash));
  const received = Buffer.from(signature);
  return expected.length === received.length && timingSafeEqual(expected, received) && payload.exp > Date.now() / 1000;
}
