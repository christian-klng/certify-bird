import sharp from "sharp";
import { describe, expect, it } from "vitest";
import {
  displayWebsite,
  normalizeAbout,
  normalizeLinkedInOrganizationId,
  normalizeOrganizationName,
  normalizeWebsite,
  processLogo,
} from "./organization-profile";

describe("normalizeWebsite", () => {
  it("ergänzt https:// und lässt leere Angaben leer", () => {
    expect(normalizeWebsite("ai-up.club")).toBe("https://ai-up.club/");
    expect(normalizeWebsite("  https://www.akademie.de/kurse ")).toBe("https://www.akademie.de/kurse");
    expect(normalizeWebsite("")).toBeNull();
    expect(normalizeWebsite(undefined)).toBeNull();
  });

  it("lehnt andere Protokolle und Unbrauchbares ab", () => {
    expect(normalizeWebsite("javascript:alert(1)")).toBeUndefined();
    expect(normalizeWebsite("ftp://akademie.de")).toBeUndefined();
    expect(normalizeWebsite("localhost")).toBeUndefined();
    expect(normalizeWebsite("https://nutzer:geheim@akademie.de")).toBeUndefined();
    expect(normalizeWebsite(`https://${"a".repeat(200)}.de`)).toBeUndefined();
  });

  it("zeigt die Adresse ohne Protokoll", () => {
    expect(displayWebsite("https://ai-up.club/")).toBe("ai-up.club");
    expect(displayWebsite("https://www.akademie.de/kurse")).toBe("www.akademie.de/kurse");
  });
});

describe("normalizeOrganizationName", () => {
  it("kürzt Leerraum und verlangt 2 bis 120 Zeichen", () => {
    expect(normalizeOrganizationName("  AI   UP Club ")).toBe("AI UP Club");
    expect(normalizeOrganizationName("A")).toBeNull();
    expect(normalizeOrganizationName("   ")).toBeNull();
    expect(normalizeOrganizationName("x".repeat(121))).toBeNull();
    expect(normalizeOrganizationName(null)).toBeNull();
  });
});

describe("normalizeLinkedInOrganizationId", () => {
  it("nimmt die Nummer, die Adresse mit Nummer und die URN", () => {
    expect(normalizeLinkedInOrganizationId(" 12345678 ")).toBe("12345678");
    expect(
      normalizeLinkedInOrganizationId("https://www.linkedin.com/company/12345678/admin/dashboard/"),
    ).toBe("12345678");
    expect(normalizeLinkedInOrganizationId("de.linkedin.com/company/12345678")).toBe("12345678");
    expect(normalizeLinkedInOrganizationId("urn:li:organization:12345678")).toBe("12345678");
  });

  it("lässt leere Angaben leer", () => {
    expect(normalizeLinkedInOrganizationId("")).toBeNull();
    expect(normalizeLinkedInOrganizationId("   ")).toBeNull();
    expect(normalizeLinkedInOrganizationId(null)).toBeNull();
  });

  it("lehnt sprechende Namen und fremde Adressen ab", () => {
    expect(normalizeLinkedInOrganizationId("https://www.linkedin.com/company/akademie/")).toBeUndefined();
    expect(normalizeLinkedInOrganizationId("akademie")).toBeUndefined();
    expect(normalizeLinkedInOrganizationId("https://evil.example/company/12345678")).toBeUndefined();
    expect(normalizeLinkedInOrganizationId("https://linkedin.com.evil.example/company/1")).toBeUndefined();
    expect(normalizeLinkedInOrganizationId("https://www.linkedin.com/in/12345678")).toBeUndefined();
    expect(normalizeLinkedInOrganizationId("1".repeat(16))).toBeUndefined();
  });
});

describe("normalizeAbout", () => {
  it("kürzt Leerraum und begrenzt die Länge", () => {
    expect(normalizeAbout("  Wir bilden aus.\r\n ")).toBe("Wir bilden aus.");
    expect(normalizeAbout("x".repeat(601))).toBeNull();
  });
});

describe("processLogo", () => {
  it("verkleinert ein großes Bild und liefert PNG", async () => {
    const jpeg = await sharp({
      create: { width: 1600, height: 800, channels: 3, background: "#1f7fc0" },
    })
      .jpeg()
      .toBuffer();
    const logo = await processLogo(new Uint8Array(jpeg));
    expect(logo).not.toBeNull();
    const meta = await sharp(Buffer.from(logo!)).metadata();
    expect(meta).toMatchObject({ format: "png", width: 400, height: 200 });
  });

  it("lehnt Dateien ab, die kein Bild sind", async () => {
    expect(await processLogo(new TextEncoder().encode("<svg onload=alert(1)>"))).toBeNull();
  });
});
