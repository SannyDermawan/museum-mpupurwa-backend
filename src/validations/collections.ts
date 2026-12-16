import { z } from "zod";
import { isGoogleDriveFileUrl, isYouTubeUrl } from "../lib/validate";
import { isVercelBlobUrl } from "../services/blob.service";
import { COLLECTION_ERAS } from "../types/collections";
import { oneOf, optionalText, requiredText } from "./common";

const noSpaces = (value: string) => !/\s/.test(value);

/** Body of POST and PATCH /api/collections. Lengths follow the columns in prisma/schema.prisma. */
export const collectionSchema = z.object({
  name: requiredText("Nama koleksi wajib diisi.", 150, "Nama koleksi"),
  era: oneOf(COLLECTION_ERAS, `Era harus salah satu dari: ${COLLECTION_ERAS.join(", ")}.`),
  period: optionalText(80, "Periode"),
  origin: optionalText(120, "Asal temuan"),
  material: optionalText(100, "Bahan"),
  dimensions: optionalText(120, "Ukuran"),
  meaning: optionalText(10_000, "Makna"),
  videoUrl: optionalText(255, "Link video").refine(
    (value) => value === null || isYouTubeUrl(value),
    "Link video harus berupa link YouTube, mis. https://youtu.be/xxxxxxxxxxx.",
  ),
  photoUrl: optionalText(500, "URL foto").refine(
    (value) => value === null || (noSpaces(value) && isVercelBlobUrl(value)),
    "URL foto harus berasal dari Vercel Blob (https).",
  ),
  pdfUrl: optionalText(500, "URL PDF").refine(
    (value) => value === null || (noSpaces(value) && (isVercelBlobUrl(value) || isGoogleDriveFileUrl(value))),
    "Link PDF harus berupa link berkas Google Drive atau file yang diunggah.",
  ),
});
