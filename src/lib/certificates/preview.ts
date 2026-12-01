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

/**
 * Bild für Link-Vorschauen beim Teilen (og:image), im Format, das LinkedIn
 * und andere empfehlen. Das Zertifikat steht mit Rand mittig auf einer
 * ruhigen Fläche, damit nichts abgeschnitten wird, egal ob quer oder hoch.
 * Wie die öffentliche Vorschau zu grob, um als Ersatz für das PDF zu dienen.
 */
export const SHARE_IMAGE = { width: 1200, height: 627 } as const;
const SHARE_PADDING = 48;
const SHARE_BACKGROUND = "#eef3f8";
const SHARE_PAGE_BORDER = "#d5dde6";

export async function renderShareImageJpeg(pdf: Uint8Array): Promise<Uint8Array<ArrayBuffer>> {
  const [png] = await pdf2img(pdf, { scale: 1.5, range: { end: 1 } });
  return composeShareImage(Buffer.from(png));
}

/** Setzt die gerasterte erste Seite auf die Fläche des Teilen-Bildes. */
export async function composeShareImage(page: Buffer): Promise<Uint8Array<ArrayBuffer>> {
  const fitted = await sharp(page)
    .flatten({ background: "#ffffff" })
    .resize({
      width: SHARE_IMAGE.width - 2 * SHARE_PADDING - 2,
      height: SHARE_IMAGE.height - 2 * SHARE_PADDING - 2,
      fit: "inside",
    })
    .extend({ top: 1, bottom: 1, left: 1, right: 1, background: SHARE_PAGE_BORDER })
    .png()
    .toBuffer();
  const jpeg = await sharp({
    create: { ...SHARE_IMAGE, channels: 3, background: SHARE_BACKGROUND },
  })
    .composite([{ input: fitted, gravity: "center" }])
    .jpeg({ quality: 80, mozjpeg: true })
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
