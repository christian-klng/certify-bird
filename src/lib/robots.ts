import type { MetadataRoute } from "next";

// Öffentliche Zertifikatsseiten sollen sich teilen lassen, aber nicht über
// Suchmaschinen oder KI-Assistenten auffindbar sein: Die Einwilligung gilt für
// Personen, die die Adresse kennen (siehe src/lib/certificates/consent.ts).

/**
 * Für jede Antwort eines Mandanten als HTTP-Header (siehe src/proxy.ts). Als
 * Header wirkt das auch bei Crawlern ohne JavaScript: Das Meta-Tag streamt Next
 * für die meisten von ihnen erst in den <body>, wo es nicht zählt.
 * nosnippet hält die Seiten auch aus KI-Übersichten in Suchergebnissen heraus.
 */
export const NO_INDEX = "noindex, nofollow, noarchive, nosnippet, noimageindex";

/**
 * Crawler, die für KI-Modelle, KI-Suche oder Archive sammeln. Sie beachten
 * robots.txt, aber nicht unbedingt noindex, und bekommen deshalb gar nichts.
 */
export const BLOCKED_CRAWLERS = [
  // OpenAI
  "GPTBot",
  "OAI-SearchBot",
  "ChatGPT-User",
  // Anthropic
  "ClaudeBot",
  "Claude-SearchBot",
  "Claude-User",
  "anthropic-ai",
  // Perplexity
  "PerplexityBot",
  "Perplexity-User",
  // Training-Freigaben von Google und Apple; deren Suche bleibt davon unberührt.
  "Google-Extended",
  "Applebot-Extended",
  // Weitere KI-Sammler
  "CCBot",
  "Bytespider",
  "Meta-ExternalAgent",
  "Amazonbot",
  "cohere-ai",
  "Diffbot",
  "YouBot",
  "MistralAI-User",
  "DuckAssistBot",
  // Archive: Ein archivierter Stand bliebe nach einem Widerruf erhalten.
  "ia_archiver",
  "archive.org_bot",
];

/**
 * Suchmaschinen werden bewusst nicht ausgesperrt: Nur wer eine Seite abrufen
 * darf, sieht ihr noindex. Ausgesperrt könnte Google eine irgendwo verlinkte
 * Adresse trotzdem ohne Inhalt aufnehmen. Vorschau-Bots (LinkedIn, Slack,
 * WhatsApp …) brauchen die Seite zum Teilen.
 */
export function robotsRules(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: BLOCKED_CRAWLERS, disallow: "/" },
      { userAgent: "*", allow: "/" },
    ],
  };
}
