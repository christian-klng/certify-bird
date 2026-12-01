import { certificateValues, issuanceDesign } from "@/lib/certificates/issuances";
import { renderPdf } from "@/lib/certificates/pdf";
import { PUBLIC_PREVIEW, renderPreviewJpeg } from "@/lib/certificates/preview";
import { findPublishedCertificate } from "@/lib/certificates/public";
import { getCurrentTenant } from "@/lib/current-tenant";
import { NO_INDEX } from "@/lib/robots";

// Die öffentliche Seite kann jeder aufrufen, der die Adresse kennt. Damit nicht
// jeder Aufruf ein PDF erzeugt und rastert, bleiben fertige Bilder eine Weile im
// Speicher. Die Einwilligung wird trotzdem bei jeder Anfrage geprüft (unten und
// im Proxy): Nach dem Widerruf liefert diese Route sofort nichts mehr.
const CACHE_TTL_MS = 60 * 60 * 1000;
const CACHE_MAX_ENTRIES = 200;
const cache = new Map<string, { jpeg: Promise<Uint8Array<ArrayBuffer>>; expiresAt: number }>();

function cachedPreview(key: string, render: () => Promise<Uint8Array<ArrayBuffer>>) {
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

/** Ein kleines Vorschaubild eines veröffentlichten Zertifikats. Das PDF selbst ist nicht öffentlich. */
export async function GET(_request: Request, context: RouteContext<"/z/[id]/preview">) {
  const tenant = await getCurrentTenant();
  if (tenant.kind !== "tenant") return new Response(null, { status: 404 });
  const { id } = await context.params;

  const certificate = await findPublishedCertificate(tenant.organization.id, id);
  if (!certificate) return new Response(null, { status: 404 });

  // Name und Ausstellung gehören zum Schlüssel, falls die Verwaltung den Namen korrigiert.
  const key = `${certificate.id}:${certificate.issuanceId}:${certificate.recipientName}`;
  const jpeg = await cachedPreview(key, async () =>
    renderPreviewJpeg(
      await renderPdf(
        issuanceDesign(certificate.issuance),
        certificateValues(certificate.issuance, certificate.recipientName),
      ),
      PUBLIC_PREVIEW,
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
