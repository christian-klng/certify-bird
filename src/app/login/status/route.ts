import { createHash } from "node:crypto";
import { cookies } from "next/headers";
import { getCurrentParticipant, SESSION_COOKIE } from "@/lib/auth/request";

/**
 * Für den Tab, der auf die Anmeldung wartet: welche Sitzung dieser Browser
 * gerade hat und wohin es damit geht. Löst ein Webmailer den Anmeldelink in
 * einem abgeschirmten Fenster ein, landet das Cookie trotzdem im Browser; der
 * ursprüngliche Tab sieht die neue Sitzung hier und geht selbst weiter.
 *
 * `session` ist nur ein Kennzeichen, an dem der Tab erkennt, dass eine neue
 * Sitzung entstanden ist. Aus ihm lässt sich die Sitzung nicht ableiten.
 */
export async function GET() {
  const sessionToken = (await cookies()).get(SESSION_COOKIE)?.value;
  const participant = sessionToken ? await getCurrentParticipant() : null;
  const body = participant
    ? {
        session: createHash("sha256").update(`login-status:${sessionToken}`).digest("hex").slice(0, 16),
        target: participant.isMember ? "/admin" : "/meine-zertifikate",
      }
    : { session: null, target: null };
  return Response.json(body, { headers: { "Cache-Control": "no-store" } });
}
