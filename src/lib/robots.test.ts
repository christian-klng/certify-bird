import { describe, expect, it } from "vitest";
import { BLOCKED_CRAWLERS, NO_INDEX, robotsRules } from "./robots";

describe("robotsRules", () => {
  const rules = [robotsRules().rules].flat();
  const blocked = rules.filter((rule) => rule.disallow === "/").flatMap((rule) => rule.userAgent);

  it("sperrt KI- und Archiv-Crawler aus", () => {
    for (const bot of ["GPTBot", "OAI-SearchBot", "ClaudeBot", "PerplexityBot", "CCBot"]) {
      expect(blocked).toContain(bot);
    }
  });

  it("lässt Suchmaschinen und Vorschau-Bots herein, damit sie noindex sehen und teilen können", () => {
    for (const bot of ["Googlebot", "Bingbot", "LinkedInBot", "facebookexternalhit", "*"]) {
      expect(blocked).not.toContain(bot);
    }
    expect(rules).toContainEqual({ userAgent: "*", allow: "/" });
  });

  it("führt keinen Crawler doppelt", () => {
    expect(new Set(BLOCKED_CRAWLERS).size).toBe(BLOCKED_CRAWLERS.length);
  });

  it("verbietet Index, Archiv und Ausschnitte", () => {
    expect(NO_INDEX).toMatch(/\bnoindex\b/);
    expect(NO_INDEX).toMatch(/\bnoarchive\b/);
    expect(NO_INDEX).toMatch(/\bnosnippet\b/);
  });
});
