import sharp from "sharp";

/**
 * Profil des Anbieters: Website, Kurzprofil und Logo. Es steht auf der
 * öffentlichen Zertifikatsseite und im Profil des Ausstellers im Open Badge.
 */

export const MIN_NAME_LENGTH = 2;
export const MAX_NAME_LENGTH = 120;
export const MAX_ABOUT_LENGTH = 600;
export const MAX_WEBSITE_LENGTH = 200;
/** Größte Datei, die zum Hochladen angenommen wird. */
export const MAX_LOGO_UPLOAD_BYTES = 2 * 1024 * 1024;
/** Kantenlänge, auf die das Logo höchstens verkleinert wird. */
const LOGO_SIZE = 400;

/**
 * Prüft die Website-Adresse. Ohne Protokoll wird https:// ergänzt. Liefert
 * null für "keine Angabe" und undefined, wenn die Adresse unbrauchbar ist.
 */
export function normalizeWebsite(value: unknown): string | null | undefined {
  if (value === undefined || value === null) return null;
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  if (trimmed === "") return null;
  if (trimmed.length > MAX_WEBSITE_LENGTH) return undefined;
  const withProtocol = /^[a-z][a-z0-9+.-]*:/i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const url = new URL(withProtocol);
    if (url.protocol !== "https:" && url.protocol !== "http:") return undefined;
    if (!url.hostname.includes(".") || url.username || url.password) return undefined;
    return url.toString();
  } catch {
    return undefined;
  }
}

/** Die Website ohne Protokoll und Schrägstrich am Ende, für die Anzeige. */
export function displayWebsite(website: string): string {
  return website.replace(/^https?:\/\//, "").replace(/\/$/, "");
}

/**
 * Prüft den Namen des Anbieters, mit denselben Grenzen wie bei der
 * Registrierung. Mehrfache Leerzeichen werden eins; null, wenn er nicht passt.
 */
export function normalizeOrganizationName(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const name = value.trim().replace(/\s+/g, " ");
  return name.length >= MIN_NAME_LENGTH && name.length <= MAX_NAME_LENGTH ? name : null;
}

/** Kürzt das Kurzprofil; null, wenn es zu lang ist. */
export function normalizeAbout(value: unknown): string | null {
  if (value === undefined || value === null) return "";
  if (typeof value !== "string") return null;
  const about = value.trim().replace(/\r\n?/g, "\n");
  return about.length <= MAX_ABOUT_LENGTH ? about : null;
}

/**
 * Verkleinert ein hochgeladenes Bild und kodiert es neu als PNG. Durch das
 * Neukodieren wird nie die hochgeladene Datei selbst ausgeliefert, sondern nur
 * die Pixel. Liefert null, wenn sich die Datei nicht als Bild lesen lässt.
 */
export async function processLogo(upload: Uint8Array): Promise<Uint8Array<ArrayBuffer> | null> {
  try {
    const png = await sharp(upload, { limitInputPixels: 40_000_000 })
      .rotate()
      .resize({ width: LOGO_SIZE, height: LOGO_SIZE, fit: "inside", withoutEnlargement: true })
      .png()
      .toBuffer();
    return new Uint8Array(png);
  } catch {
    return null;
  }
}
