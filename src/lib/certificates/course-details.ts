/**
 * Angaben zur Weiterbildung, die eine Vorlage für die öffentliche
 * Zertifikatsseite und das Open Badge festlegt. Sie werden wie die
 * Beschreibung in die Kohorte kopiert und stehen mit dem ersten Zertifikat fest.
 */
export type CourseDetails = {
  /** Was die Teilnehmenden können, eine Angabe pro Eintrag. */
  learningOutcomes: string[];
  /** Schlagworte. */
  topics: string[];
  /** Wie der Leistungsnachweis erbracht wird. */
  criteria: string;
  /** Form der Weiterbildung, z. B. "Projektseminar in Präsenz". */
  format: string;
  /** Umfang als Text, z. B. "2 SWS, 60 Stunden". */
  workload: string;
  /** Leistungspunkte nach ECTS. */
  ects: number | null;
};

export const EMPTY_COURSE_DETAILS: CourseDetails = {
  learningOutcomes: [],
  topics: [],
  criteria: "",
  format: "",
  workload: "",
  ects: null,
};

export const COURSE_DETAIL_LIMITS = {
  learningOutcomes: { items: 20, length: 300 },
  topics: { items: 30, length: 60 },
  criteria: 2000,
  format: 200,
  workload: 200,
  ects: 300,
} as const;

/** Die Angaben aus einem Datensatz (Vorlage oder Kohorte), z. B. zum Kopieren. */
export function pickCourseDetails(source: CourseDetails): CourseDetails {
  return {
    learningOutcomes: source.learningOutcomes,
    topics: source.topics,
    criteria: source.criteria,
    format: source.format,
    workload: source.workload,
    ects: source.ects,
  };
}

function oneLine(value: string): string {
  return value.trim().replace(/\s+/g, " ");
}

function readText(value: unknown, max: number, label: string, multiline = false) {
  if (value === undefined || value === null) return "";
  if (typeof value !== "string") throw new Error(`${label} ist unlesbar.`);
  const text = multiline ? value.trim().replace(/\r\n?/g, "\n") : oneLine(value);
  if (text.length > max) throw new Error(`${label} ist zu lang (höchstens ${max} Zeichen).`);
  return text;
}

function readList(
  value: unknown,
  limits: { items: number; length: number },
  label: string,
): string[] {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value) || value.some((item) => typeof item !== "string")) {
    throw new Error(`${label}: Die Angabe ist unlesbar.`);
  }
  const items = (value as string[]).map(oneLine).filter((item) => item.length > 0);
  const unique = [...new Set(items)];
  if (unique.length > limits.items) {
    throw new Error(`${label}: höchstens ${limits.items} Einträge.`);
  }
  const tooLong = unique.find((item) => item.length > limits.length);
  if (tooLong) {
    throw new Error(`${label}: „${tooLong.slice(0, 40)}…“ ist zu lang (höchstens ${limits.length} Zeichen).`);
  }
  return unique;
}

/** Liest ECTS aus Zahl oder Text ("2,5" wie "2.5"); leer heißt: keine Angabe. */
function readEcts(value: unknown): number | null {
  if (value === undefined || value === null || value === "") return null;
  const number =
    typeof value === "number" ? value : typeof value === "string" ? Number(value.trim().replace(",", ".")) : NaN;
  if (!Number.isFinite(number) || number <= 0 || number > COURSE_DETAIL_LIMITS.ects) {
    throw new Error(`ECTS: bitte eine Zahl größer 0 und höchstens ${COURSE_DETAIL_LIMITS.ects}.`);
  }
  if (Math.round(number * 100) !== number * 100) {
    throw new Error("ECTS: höchstens zwei Nachkommastellen.");
  }
  return number;
}

/** Prüft die Angaben aus dem Vorlagen-Editor. */
export function readCourseDetails(
  input: unknown,
): { ok: true; details: CourseDetails } | { ok: false; error: string } {
  const value = (input ?? {}) as Record<string, unknown>;
  if (typeof value !== "object") return { ok: false, error: "Die Angaben sind unlesbar." };
  try {
    return {
      ok: true,
      details: {
        learningOutcomes: readList(value.learningOutcomes, COURSE_DETAIL_LIMITS.learningOutcomes, "Lernziele"),
        topics: readList(value.topics, COURSE_DETAIL_LIMITS.topics, "Themen"),
        criteria: readText(value.criteria, COURSE_DETAIL_LIMITS.criteria, "Der Leistungsnachweis", true),
        format: readText(value.format, COURSE_DETAIL_LIMITS.format, "Das Format"),
        workload: readText(value.workload, COURSE_DETAIL_LIMITS.workload, "Der Umfang"),
        ects: readEcts(value.ects),
      },
    };
  } catch (error) {
    return { ok: false, error: (error as Error).message };
  }
}

/** Zerlegt Text aus einem Eingabefeld in Einträge: eine Zeile pro Eintrag. */
export function splitLines(text: string): string[] {
  return text.split(/\r?\n/).map((line) => line.replace(/^\s*(?:[-–•*]|\d{1,3}[.)])\s+/, ""));
}

/** Zerlegt Schlagworte, getrennt durch Komma oder Zeilenumbruch. */
export function splitTopics(text: string): string[] {
  return text.split(/[,\n]/);
}

const ectsFormat = new Intl.NumberFormat("de-DE", { maximumFractionDigits: 2 });

/** Umfang für die Anzeige, z. B. "2,5 ECTS · 2 SWS"; leer ohne Angaben. */
export function formatScope(details: Pick<CourseDetails, "ects" | "workload">): string {
  return [details.ects !== null ? `${ectsFormat.format(details.ects)} ECTS` : "", details.workload]
    .filter(Boolean)
    .join(" · ");
}

const periodFormat = new Intl.DateTimeFormat("de-DE", { dateStyle: "long", timeZone: "UTC" });
const monthFormat = new Intl.DateTimeFormat("de-DE", { month: "long", timeZone: "UTC" });

/**
 * Zeitraum einer Kohorte für die Anzeige, möglichst knapp:
 * "6. Oktober – 24. November 2026"; fehlt ein Ende, nur der Anfang mit "ab".
 */
export function formatPeriod(startsOn: Date | null, endsOn: Date | null): string {
  if (!startsOn && !endsOn) return "";
  if (!startsOn) return `bis ${periodFormat.format(endsOn!)}`;
  if (!endsOn) return `ab ${periodFormat.format(startsOn)}`;
  if (startsOn.getTime() === endsOn.getTime()) return periodFormat.format(startsOn);
  const sameYear = startsOn.getUTCFullYear() === endsOn.getUTCFullYear();
  const start = sameYear
    ? `${startsOn.getUTCDate()}. ${monthFormat.format(startsOn)}`
    : periodFormat.format(startsOn);
  return `${start} – ${periodFormat.format(endsOn)}`;
}

/**
 * Liest den Zeitraum einer Kohorte aus zwei Datumsfeldern (JJJJ-MM-TT).
 * Beide dürfen leer sein; das Ende darf nicht vor dem Anfang liegen.
 */
export function readPeriod(
  start: unknown,
  end: unknown,
): { ok: true; startsOn: Date | null; endsOn: Date | null } | { ok: false; error: string } {
  const read = (value: unknown): Date | null | undefined => {
    if (value === undefined || value === null || value === "") return null;
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
    const date = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value) ? date : undefined;
  };
  const startsOn = read(start);
  const endsOn = read(end);
  if (startsOn === undefined || endsOn === undefined) {
    return { ok: false, error: "Bitte gib den Zeitraum als gültiges Datum an." };
  }
  if (startsOn && endsOn && endsOn < startsOn) {
    return { ok: false, error: "Das Ende des Zeitraums liegt vor dem Anfang." };
  }
  return { ok: true, startsOn, endsOn };
}
