import { describe, expect, it } from "vitest";
import {
  formatPeriod,
  formatScope,
  readCourseDetails,
  readPeriod,
  splitLines,
  splitTopics,
} from "./course-details";

describe("readCourseDetails", () => {
  it("nimmt fehlende Angaben als leer", () => {
    expect(readCourseDetails({})).toEqual({
      ok: true,
      details: { learningOutcomes: [], topics: [], criteria: "", format: "", workload: "", ects: null },
    });
  });

  it("bereinigt Listen: Leerzeichen, leere und doppelte Einträge", () => {
    const result = readCourseDetails({
      learningOutcomes: ["  KI verstehen ", "", "KI   verstehen", "Prompts schreiben"],
      topics: ["Ethik", " Ethik "],
    });
    expect(result.ok && result.details.learningOutcomes).toEqual(["KI verstehen", "Prompts schreiben"]);
    expect(result.ok && result.details.topics).toEqual(["Ethik"]);
  });

  it("liest ECTS mit Komma oder Punkt", () => {
    expect(readCourseDetails({ ects: "2,5" })).toMatchObject({ ok: true, details: { ects: 2.5 } });
    expect(readCourseDetails({ ects: 5 })).toMatchObject({ ok: true, details: { ects: 5 } });
    expect(readCourseDetails({ ects: "" })).toMatchObject({ ok: true, details: { ects: null } });
  });

  it("lehnt unsinnige ECTS ab", () => {
    expect(readCourseDetails({ ects: "0" }).ok).toBe(false);
    expect(readCourseDetails({ ects: "viel" }).ok).toBe(false);
    expect(readCourseDetails({ ects: "1,234" }).ok).toBe(false);
    expect(readCourseDetails({ ects: 1000 }).ok).toBe(false);
  });

  it("lehnt zu lange oder zu viele Angaben ab", () => {
    expect(readCourseDetails({ format: "x".repeat(201) }).ok).toBe(false);
    expect(readCourseDetails({ topics: Array.from({ length: 31 }, (_, i) => `T${i}`) }).ok).toBe(false);
    expect(readCourseDetails({ learningOutcomes: ["x".repeat(301)] }).ok).toBe(false);
    expect(readCourseDetails({ topics: "Ethik" }).ok).toBe(false);
  });

  it("behält Zeilenumbrüche nur im Leistungsnachweis", () => {
    const result = readCourseDetails({ criteria: "Übungen\nAnwesenheit", format: "Seminar\nPräsenz" });
    expect(result).toMatchObject({
      ok: true,
      details: { criteria: "Übungen\nAnwesenheit", format: "Seminar Präsenz" },
    });
  });
});

describe("Eingabefelder zerlegen", () => {
  it("entfernt Aufzählungszeichen und Nummern am Zeilenanfang", () => {
    expect(splitLines("1. Eins\n- Zwei\n• Drei\nVier")).toEqual(["Eins", "Zwei", "Drei", "Vier"]);
  });

  it("trennt Themen an Kommas und Zeilen", () => {
    expect(splitTopics("Ethik, Recht\nVibe Coding")).toEqual(["Ethik", " Recht", "Vibe Coding"]);
  });
});

describe("Anzeige", () => {
  it("fasst den Umfang zusammen", () => {
    expect(formatScope({ ects: 2.5, workload: "2 SWS" })).toBe("2,5 ECTS · 2 SWS");
    expect(formatScope({ ects: null, workload: "16 Stunden" })).toBe("16 Stunden");
    expect(formatScope({ ects: null, workload: "" })).toBe("");
  });

  it("schreibt den Zeitraum knapp", () => {
    const d = (value: string) => new Date(`${value}T00:00:00Z`);
    expect(formatPeriod(d("2026-10-06"), d("2026-11-24"))).toBe("6. Oktober – 24. November 2026");
    expect(formatPeriod(d("2025-12-01"), d("2026-01-31"))).toBe("1. Dezember 2025 – 31. Januar 2026");
    expect(formatPeriod(d("2026-10-06"), null)).toBe("ab 6. Oktober 2026");
    expect(formatPeriod(d("2026-10-06"), d("2026-10-06"))).toBe("6. Oktober 2026");
    expect(formatPeriod(null, null)).toBe("");
  });
});

describe("readPeriod", () => {
  it("nimmt leere Felder als keine Angabe", () => {
    expect(readPeriod("", undefined)).toEqual({ ok: true, startsOn: null, endsOn: null });
  });

  it("liest gültige Daten", () => {
    expect(readPeriod("2026-10-06", "2026-11-24")).toEqual({
      ok: true,
      startsOn: new Date("2026-10-06T00:00:00Z"),
      endsOn: new Date("2026-11-24T00:00:00Z"),
    });
  });

  it("lehnt ungültige Daten und ein Ende vor dem Anfang ab", () => {
    expect(readPeriod("2026-02-30", "").ok).toBe(false);
    expect(readPeriod("morgen", "").ok).toBe(false);
    expect(readPeriod("2026-11-24", "2026-10-06").ok).toBe(false);
  });
});
