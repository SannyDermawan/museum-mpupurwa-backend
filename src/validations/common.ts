// Building blocks for the Zod schemas of the backend. The frontend has its own schemas (lib/validations) for fast
// feedback; these are the ones that protect the data, because a request can be sent without the web form.

import { z } from "zod";
import { MAX_PASSWORD_BYTES, validatePassword } from "../lib/validatePassword";
import { PERSON_NAME_RULE, isPersonName, isValidEmail } from "../lib/validate";

export const EDUCATION_LEVELS = ["Mahasiswa", "Pelajar", "Umum"] as const;

/** Anything that is not text counts as empty, so a wrong type gives the same friendly message as a missing field. */
export const asText = (value: unknown) => (typeof value === "string" ? value.trim() : "");

export const requiredText = (requiredMessage: string, max: number, label: string) =>
  z.preprocess(asText, z.string().min(1, requiredMessage).max(max, `${label} maksimal ${max} karakter.`));

/** Optional text: "" becomes null, the way it is stored in the database. */
export const optionalText = (max: number, label: string) =>
  z.preprocess(
    asText,
    z
      .string()
      .max(max, `${label} maksimal ${max} karakter.`)
      .transform((value) => value || null),
  );

export const personName = (label: string) =>
  requiredText(`${label} wajib diisi.`, 100, label).refine(isPersonName, `${label} ${PERSON_NAME_RULE}`);

export const email = z.preprocess(
  asText,
  z
    .string()
    .min(1, "Email wajib diisi.")
    .max(150, "Email maksimal 150 karakter.")
    .refine(isValidEmail, "Format email tidak valid."),
);

export const phone = z.preprocess(asText, z.string().regex(/^[0-9+\-\s]{8,20}$/, "Nomor HP tidak valid."));

export const oneOf = <const T extends readonly [string, ...string[]]>(values: T, message: string) =>
  z.enum(values, { error: message });

/** A new password: the strength rules live in lib/validatePassword.ts. */
export const newPassword = z.unknown().optional().transform((value, context) => {
  const message =
    validatePassword(value) ??
    (Buffer.byteLength(value as string) > MAX_PASSWORD_BYTES ? `Kata sandi maksimal ${MAX_PASSWORD_BYTES} karakter.` : null);
  if (message) {
    context.addIssue({ code: "custom", message });
    return z.NEVER;
  }
  return value as string;
});

export type Parsed<T> = { ok: true; data: T } | { ok: false; message: string };

/** Checks a request body. On failure only the first message is returned: the API answers with one message at a time. */
export function parseBody<T extends z.ZodType>(schema: T, body: unknown): Parsed<z.output<T>> {
  const input = body && typeof body === "object" && !Array.isArray(body) ? body : {};
  const result = schema.safeParse(input);
  return result.success
    ? { ok: true, data: result.data }
    : { ok: false, message: result.error.issues[0]?.message ?? "Data tidak valid." };
}
