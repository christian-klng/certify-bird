/**
 * Wann ein Abruf der öffentlichen Zertifikatsseite als Aufruf zählt.
 *
 * Gezählt werden nur Menschen, die die Seite selbst öffnen. Nicht mit:
 * - Bots, Crawler und Link-Vorschauen (LinkedIn, Slack, WhatsApp usw.)
 * - Vorabrufe des Browsers und Abrufe durch die App selbst (RSC)
 * - wer beim Mandanten angemeldet ist: die Person selbst und die Verwaltung
 *
 * Ganz genau wird die Zahl so nie; sie soll ein Gefühl für die Resonanz geben.
 * Es wird nichts über die Besucher gespeichert, nur die Zahl erhöht.
 */

const NON_HUMAN =
  /bot\b|bot\/|crawl|spider|slurp|preview|facebookexternalhit|facebookcatalog|meta-externalagent|linkedinapp|embedly|whatsapp|telegram|skype|discord|slack|vkshare|pinterest|tumblr|redditbot|mastodon|bluesky|headless|phantom|lighthouse|pingdom|uptime|monitor|curl|wget|python|httpclient|http-client|go-http|java\/|okhttp|node-fetch|undici|axios|postman|insomnia/i;

export type ViewRequest = {
  method: string;
  userAgent: string | null;
  /** Ob die Anfrage ein Sitzungs-Cookie des Mandanten trägt. */
  signedIn: boolean;
  header: (name: string) => string | null;
};

export function countsAsView(request: ViewRequest): boolean {
  if (request.method !== "GET") return false;
  if (request.signedIn) return false;
  const userAgent = request.userAgent?.trim();
  if (!userAgent || NON_HUMAN.test(userAgent)) return false;
  // Abrufe durch die App selbst und Vorabrufe des Browsers.
  if (request.header("rsc") !== null || request.header("next-router-prefetch") !== null) {
    return false;
  }
  const purpose = `${request.header("sec-purpose") ?? ""} ${request.header("purpose") ?? ""}`;
  if (/prefetch|prerender/i.test(purpose)) return false;
  // Moderne Browser sagen, wofür sie abrufen. Fehlt die Angabe, zählt der Abruf.
  const dest = request.header("sec-fetch-dest");
  return dest === null || dest === "document";
}
