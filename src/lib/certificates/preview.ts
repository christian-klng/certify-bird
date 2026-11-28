import { pdf2img } from "@pdfme/converter";
import sharp from "sharp";

/** Breite der Vorschau in Pixeln; reicht für scharfe Darstellung auf Retina-Displays. */
const PREVIEW_WIDTH = 1200;

/** Rendert die erste Seite eines PDFs als verkleinertes JPG. */
export async function renderPreviewJpeg(pdf: Uint8Array): Promise<Uint8Array<ArrayBuffer>> {
  // Doppelte Auflösung, damit nach dem Verkleinern auch kleine Schrift sauber bleibt.
  const [png] = await pdf2img(pdf, { scale: 2, range: { end: 1 } });
  const jpeg = await sharp(Buffer.from(png))
    .resize({ width: PREVIEW_WIDTH, withoutEnlargement: true })
    .flatten({ background: "#ffffff" })
    .jpeg({ quality: 82, mozjpeg: true })
    .toBuffer();
  return new Uint8Array(jpeg);
}

/** Antwort mit dem Vorschaubild; nur im Browser der Person kurz zwischengespeichert. */
export function jpegResponse(jpeg: Uint8Array<ArrayBuffer>): Response {
  return new Response(jpeg, {
    headers: {
      "Content-Type": "image/jpeg",
      "Cache-Control": "private, max-age=300",
    },
  });
}
