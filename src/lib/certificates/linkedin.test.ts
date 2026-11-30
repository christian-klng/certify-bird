import { describe, expect, it } from "vitest";
import { linkedInAddToProfileUrl } from "./linkedin";

const base = {
  name: "Prompting für Fortgeschrittene & KI-Agenten",
  issuedOn: new Date("2026-01-31T00:00:00Z"),
  organizationName: "AI UP Club",
  certUrl: "https://zertifikate.ai-up.club/z/0b9f6c1e-1d2a-4b5c-8d7e-9f0a1b2c3d4e",
  certId: "0b9f6c1e-1d2a-4b5c-8d7e-9f0a1b2c3d4e",
};

describe("linkedInAddToProfileUrl", () => {
  it("setzt mit Nummer der Seite organizationId und keinen Namen", () => {
    const url = new URL(linkedInAddToProfileUrl({ ...base, organizationId: "12345678" }));
    expect(url.origin + url.pathname).toBe("https://www.linkedin.com/profile/add");
    expect(Object.fromEntries(url.searchParams)).toEqual({
      startTask: "CERTIFICATION_NAME",
      name: base.name,
      organizationId: "12345678",
      issueYear: "2026",
      issueMonth: "1",
      certUrl: base.certUrl,
      certId: base.certId,
    });
  });

  it("nimmt ohne Nummer den Namen des Anbieters", () => {
    const url = new URL(linkedInAddToProfileUrl({ ...base, organizationId: null }));
    expect(url.searchParams.get("organizationName")).toBe("AI UP Club");
    expect(url.searchParams.has("organizationId")).toBe(false);
  });

  it("kodiert Sonderzeichen, sodass kein Parameter verrutscht", () => {
    const url = linkedInAddToProfileUrl({ ...base, organizationId: null, name: "A&B=C #1 C++" });
    expect(new URL(url).searchParams.get("name")).toBe("A&B=C #1 C++");
    expect(url).toContain("name=A%26B%3DC%20%231%20C%2B%2B&");
  });
});
