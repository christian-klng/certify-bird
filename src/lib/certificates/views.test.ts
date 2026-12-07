import { describe, expect, it } from "vitest";
import { countsAsView, type ViewRequest } from "./views";

const CHROME =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

function request(overrides: Partial<ViewRequest> & { headers?: Record<string, string> } = {}) {
  const { headers = { "sec-fetch-dest": "document" }, ...rest } = overrides;
  return {
    method: "GET",
    userAgent: CHROME,
    signedIn: false,
    header: (name: string) => headers[name] ?? null,
    ...rest,
  };
}

describe("countsAsView", () => {
  it("zählt einen Browser, der die Seite öffnet", () => {
    expect(countsAsView(request())).toBe(true);
    expect(countsAsView(request({ headers: {} }))).toBe(true);
  });

  it("zählt keine Bots und Link-Vorschauen", () => {
    for (const userAgent of [
      "LinkedInBot/1.0 (compatible; Mozilla/5.0; Apache-HttpClient +http://www.linkedin.com)",
      "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)",
      "Slackbot-LinkExpanding 1.0 (+https://api.slack.com/robots)",
      "WhatsApp/2.23.20.0",
      "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
      "TelegramBot (like TwitterBot)",
      "Mozilla/5.0 (compatible; Discordbot/2.0; +https://discordapp.com)",
      "curl/8.4.0",
      "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/120.0.0.0 Safari/537.36",
    ]) {
      expect(countsAsView(request({ userAgent })), userAgent).toBe(false);
    }
    expect(countsAsView(request({ userAgent: null }))).toBe(false);
    expect(countsAsView(request({ userAgent: " " }))).toBe(false);
  });

  it("zählt angemeldete Personen nicht mit", () => {
    expect(countsAsView(request({ signedIn: true }))).toBe(false);
  });

  it("zählt nur GET", () => {
    expect(countsAsView(request({ method: "HEAD" }))).toBe(false);
  });

  it("zählt keine Vorabrufe und keine Abrufe durch die App", () => {
    expect(countsAsView(request({ headers: { "sec-purpose": "prefetch" } }))).toBe(false);
    expect(countsAsView(request({ headers: { purpose: "prefetch" } }))).toBe(false);
    expect(countsAsView(request({ headers: { rsc: "1" } }))).toBe(false);
    expect(countsAsView(request({ headers: { "next-router-prefetch": "1" } }))).toBe(false);
    expect(countsAsView(request({ headers: { "sec-fetch-dest": "image" } }))).toBe(false);
  });
});
