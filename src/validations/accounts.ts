import { z } from "zod";
import { EDUCATION_LEVELS, email, newPassword, oneOf, optionalText, personName, requiredText } from "./common";

const role = oneOf(["admin", "super_admin"], "Peran tidak valid.");

export const updateVisitorSchema = z
  .object({
    name: personName("Nama lengkap"),
    domicile: requiredText("Domisili wajib diisi.", 80, "Domisili"),
    educationLevel: oneOf(EDUCATION_LEVELS, "Tingkat pendidikan tidak valid."),
    // "—" is what the table shows for "no institution".
    institution: optionalText(150, "Asal sekolah / institusi").transform((value) => (value === "—" ? null : value)),
  })
  .refine((values) => values.educationLevel === "Umum" || values.institution !== null, {
    message: "Asal sekolah / institusi wajib diisi untuk pelajar dan mahasiswa.",
    path: ["institution"],
  });

export const createAdminSchema = z.object({
  name: personName("Nama lengkap"),
  email,
  role,
  temporaryPassword: newPassword,
});

export const updateAdminSchema = z.object({
  name: personName("Nama lengkap"),
  role,
  status: oneOf(["active", "inactive"], "Status tidak valid."),
});
