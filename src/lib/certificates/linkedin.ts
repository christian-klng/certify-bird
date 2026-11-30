/**
 * Link, mit dem eine Person ihr Zertifikat in ihr LinkedIn-Profil übernimmt
 * ("Bescheinigungen und Zertifikate"). Es ist ein gewöhnlicher Link auf
 * linkedin.com, ohne Schnittstelle oder Skript von LinkedIn: Erst beim Klick
 * erfährt LinkedIn davon. Format siehe https://addtoprofile.linkedin.com.
 */
export function linkedInAddToProfileUrl(certificate: {
  /** Titel der Weiterbildung. */
  name: string;
  /** Ausstellungsdatum (Datum ohne Uhrzeit, also in UTC zu lesen). */
  issuedOn: Date;
  /** Nummer der LinkedIn-Unternehmensseite des Anbieters, falls bekannt. */
  organizationId: string | null;
  /** Name des Anbieters; nur benutzt, wenn die Nummer fehlt. */
  organizationName: string;
  /** Öffentliche Zertifikatsseite; LinkedIn zeigt dazu "Nachweis anzeigen". */
  certUrl: string;
  certId: string;
}): string {
  const params = new URLSearchParams({ startTask: "CERTIFICATION_NAME", name: certificate.name });
  // LinkedIn verlangt das eine oder das andere, nie beides.
  if (certificate.organizationId) params.set("organizationId", certificate.organizationId);
  else params.set("organizationName", certificate.organizationName);
  params.set("issueYear", String(certificate.issuedOn.getUTCFullYear()));
  params.set("issueMonth", String(certificate.issuedOn.getUTCMonth() + 1));
  params.set("certUrl", certificate.certUrl);
  params.set("certId", certificate.certId);
  // Leerzeichen als %20 wie in den Beispielen von LinkedIn; ein echtes "+"
  // steht ohnehin schon als %2B im Wert.
  return `https://www.linkedin.com/profile/add?${params.toString().replace(/\+/g, "%20")}`;
}
