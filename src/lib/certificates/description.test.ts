import { describe, expect, it } from "vitest";
import { parseDescription } from "./description";

describe("parseDescription", () => {
  it("lässt einfachen Text als Absätze stehen", () => {
    expect(parseDescription("Erste Zeile\nzweite Zeile\n\nNeuer Absatz.")).toEqual([
      { kind: "paragraph", text: "Erste Zeile\nzweite Zeile" },
      { kind: "paragraph", text: "Neuer Absatz." },
    ]);
  });

  it("erkennt Zwischenüberschriften in Großbuchstaben", () => {
    expect(parseDescription("INHALTE\n\nText.\n\nTHEMEN DER TERMINE\nNoch mehr.")).toEqual([
      { kind: "heading", text: "INHALTE" },
      { kind: "paragraph", text: "Text." },
      { kind: "heading", text: "THEMEN DER TERMINE" },
      { kind: "paragraph", text: "Noch mehr." },
    ]);
  });

  it("hält Angaben mit Ziffern oder kurze Kürzel nicht für Überschriften", () => {
    expect(parseDescription("2,5 ECTS, 2 SWS")).toEqual([
      { kind: "paragraph", text: "2,5 ECTS, 2 SWS" },
    ]);
    expect(parseDescription("KI")).toEqual([{ kind: "paragraph", text: "KI" }]);
    expect(parseDescription("ACHTUNG!")).toEqual([{ kind: "paragraph", text: "ACHTUNG!" }]);
  });

  it("fasst nummerierte Zeilen zu einer Liste zusammen", () => {
    expect(parseDescription("1. Eins\n2. Zwei\n\n3) Drei")).toEqual([
      { kind: "list", ordered: true, items: ["Eins", "Zwei", "Drei"] },
    ]);
  });

  it("trennt nummerierte Listen und Aufzählungen", () => {
    expect(parseDescription("- a\n• b\n1. c\nDanach.")).toEqual([
      { kind: "list", ordered: false, items: ["a", "b"] },
      { kind: "list", ordered: true, items: ["c"] },
      { kind: "paragraph", text: "Danach." },
    ]);
  });

  it("verträgt Windows-Zeilenenden und leeren Text", () => {
    expect(parseDescription("A\r\n\r\nB")).toEqual([
      { kind: "paragraph", text: "A" },
      { kind: "paragraph", text: "B" },
    ]);
    expect(parseDescription("  \n ")).toEqual([]);
  });
});
