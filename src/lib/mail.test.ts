import { describe, expect, it } from "vitest";
import { describeMailError } from "./mail";

function smtpError(code: string, responseCode?: number) {
  return Object.assign(new Error("SMTP"), { code, responseCode });
}

describe("describeMailError", () => {
  it("erkennt abgelehnte Adressen", () => {
    expect(describeMailError(smtpError("EENVELOPE", 550))).toBe("Adresse vom Mailserver abgelehnt");
    expect(describeMailError(smtpError("EENVELOPE", 452))).toBe(
      "Adresse vorübergehend nicht angenommen",
    );
  });

  it("erkennt Probleme mit dem Mailserver selbst", () => {
    expect(describeMailError(smtpError("EAUTH", 535))).toBe(
      "Anmeldung am Mailserver fehlgeschlagen",
    );
    expect(describeMailError(smtpError("ECONNECTION"))).toBe("Mailserver nicht erreichbar");
    expect(describeMailError(smtpError("ETIMEDOUT"))).toBe("Mailserver nicht erreichbar");
    expect(describeMailError(smtpError("EMESSAGE", 554))).toBe("Vom Mailserver abgelehnt");
  });

  it("erkennt fehlende Einrichtung", () => {
    expect(
      describeMailError(new Error("SMTP_HOST ist nicht gesetzt, es kann keine E-Mail verschickt werden.")),
    ).toBe("Mailversand ist nicht eingerichtet");
  });

  it("kommt mit allem anderen zurecht", () => {
    expect(describeMailError(new Error("kaputt"))).toBe("Unbekannter Fehler beim Versand");
    expect(describeMailError(undefined)).toBe("Unbekannter Fehler beim Versand");
    expect(describeMailError("text")).toBe("Unbekannter Fehler beim Versand");
  });
});
