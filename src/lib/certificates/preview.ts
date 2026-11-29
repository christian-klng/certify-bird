import { pdf2img } from "@pdfme/converter";
import sharp from "sharp";

type PreviewSize = {
  /** Breite des Bildes in Pixeln. */
  width: number;
  /** JPEG-Qualität von 1 bis 100. */
  quality: number;
  /** Auflösung beim Rastern des PDFs; 1 entspricht 72 dpi. */
  scale: number;
};

/** Für die Person selbst: scharf auch auf Retina-Displays. */
export const OWN_PREVIEW: PreviewSize = { width: 1200, quality: 82, scale: 2 };

/**
 * Für die öffentliche Seite: erkennbar, aber zu grob zum Ausdrucken oder als
 * Ersatz für das PDF. Gerastert wird nur in der Auflösung, die das Bild braucht.
 */
export const PUBLIC_PREVIEW: PreviewSize = { width: 480, quality: 60, scale: 1 };

/** Rendert die erste Seite eines PDFs als verkleinertes JPG. */
export async function renderPreviewJpeg(
  pdf: Uint8Array,
  size: PreviewSize,
): Promise<Uint8Array<ArrayBuffer>> {
  const [png] = await pdf2img(pdf, { scale: size.scale, range: { end: 1 } });
  const jpeg = await sharp(Buffer.from(png))
    .resize({ width: size.width, withoutEnlargement: true })
    .flatten({ background: "#ffffff" })
    .jpeg({ quality: size.quality, mozjpeg: true })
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
