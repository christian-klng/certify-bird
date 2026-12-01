import { NO_INDEX } from "../robots";
import { certificateValues, issuanceDesign } from "./issuances";
import { renderPdf } from "./pdf";
import { findPublishedCertificate } from "./public";

// Bilder veröffentlichter Zertifikate (Vorschau auf der Seite, Bild zum
// Teilen). Die öffentliche Seite kann jeder aufrufen, der die Adresse kennt.
// Damit nicht jeder Aufruf ein PDF erzeugt und rastert, bleiben fertige Bilder
// eine Weile im Speicher. Die Einwilligung wird trotzdem bei jeder Anfrage
// geprüft (hier und im Proxy): Nach dem Widerruf kommt sofort nichts mehr.
const CACHE_TTL_MS = 60 * 60 * 1000;
const CACHE_MAX_ENTRIES = 200;
const cache = new Map<string, { jpeg: Promise<Uint8Array<ArrayBuffer>>; expiresAt: number }>();

function cached(key: string, render: () => Promise<Uint8Array<ArrayBuffer>>) {
  const now = Date.now();
  const hit = cache.get(key);
  if (hit && hit.expiresAt > now) return hit.jpeg;

  if (cache.size >= CACHE_MAX_ENTRIES) {
    // Map behält die Einfügereihenfolge: Der erste Eintrag ist der älteste.
    cache.delete(cache.keys().next().value!);
  }
  const jpeg = render();
  cache.set(key, { jpeg, expiresAt: now + CACHE_TTL_MS });
  // Fehlgeschlagene Versuche nicht aufheben, sonst bliebe der Fehler eine Stunde.
  jpeg.catch(() => cache.delete(key));
  return jpeg;
}

/**
 * Antwortet mit einem Bild des veröffentlichten Zertifikats, gerendert aus
 * dem PDF; 404 ohne Einwilligung. Das PDF selbst ist nicht öffentlich.
 */
export async function publicCertificateImage(
  organizationId: string,
  id: string,
  kind: string,
  toJpeg: (pdf: Uint8Array) => Promise<Uint8Array<ArrayBuffer>>,
): Promise<Response> {
  const certificate = await findPublishedCertificate(organizationId, id);
  if (!certificate) return new Response(null, { status: 404 });

  // Name und Ausstellung gehören zum Schlüssel, falls die Verwaltung den Namen korrigiert.
  const key = `${kind}:${certificate.id}:${certificate.issuanceId}:${certificate.recipientName}`;
  const jpeg = await cached(key, async () =>
    toJpeg(
      await renderPdf(
        issuanceDesign(certificate.issuance),
        certificateValues(certificate.issuance, certificate.recipientName),
      ),
    ),
  );

  return new Response(jpeg, {
    headers: {
      "Content-Type": "image/jpeg",
      // Nur der Browser darf kurz zwischenspeichern, kein CDN: Nach einem
      // Widerruf soll das Bild nicht noch von einem fremden Cache kommen.
      "Cache-Control": "private, max-age=300",
      "X-Robots-Tag": NO_INDEX,
    },
  });
}
