import { z } from "zod";
import { isValidEmail } from "../lib/validate";
import { asText, email, newPassword } from "./common";

const CREDENTIALS_REQUIRED = "Email dan kata sandi wajib diisi.";
const BAD_LINK = "Tautan atur ulang tidak valid.";

export const loginSchema = z.object({
  email: z.preprocess(asText, z.string().min(1, CREDENTIALS_REQUIRED).refine(isValidEmail, "Format email tidak valid.")),
  // Not trimmed and no strength rules: those only apply when a password is created.
  password: z.string({ error: CREDENTIALS_REQUIRED }).min(1, CREDENTIALS_REQUIRED),
  remember: z.unknown().optional().transform((value) => value === true),
});

export const forgotPasswordSchema = z.object({ email });

export const resetPasswordSchema = z.object({
  token: z.string({ error: BAD_LINK }).min(1, BAD_LINK).max(500, BAD_LINK),
  password: newPassword,
});
