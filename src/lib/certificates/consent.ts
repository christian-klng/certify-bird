/**
 * Wortlaut der Einwilligung in die öffentliche Zertifikatsseite. Bei jeder
 * inhaltlichen Änderung bekommt er eine neue Fassung: Zu jeder Einwilligung
 * wird gespeichert, welcher Fassung zugestimmt wurde.
 */
export const CONSENT_VERSION = "2026-11-29b";

// Fassungen:
// 2026-11     Zertifikat ansehen und herunterladen (PDF und Open Badge).
// 2026-11-29  Nur noch ansehen: Angaben und ein verkleinertes Bild, kein Download.
// 2026-11-29b Angaben zur Weiterbildung genauer benannt, Zeitraum neu.

export function consentText(issuerName: string): string {
  return (
    `Ich willige ein, dass ${issuerName} mein Zertifikat mit meinem Namen, dem ` +
    `Ausstellungsdatum und den Angaben zur Weiterbildung (Titel, Zeitraum, Beschreibung, ` +
    `Inhalte und Leistungsnachweis) unter einer öffentlichen Adresse abrufbar macht. Jede ` +
    `Person, die diese Adresse kennt, kann diese Angaben und ein verkleinertes Bild des ` +
    `Zertifikats ansehen. Die Einwilligung ist freiwillig. Ich kann sie hier jederzeit ` +
    `widerrufen; die Seite ist dann sofort nicht mehr erreichbar.`
  );
}
