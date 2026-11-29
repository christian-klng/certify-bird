"use client";

import type { Designer } from "@pdfme/ui";
import { useEffect, useRef, useState } from "react";
import {
  MAX_DESCRIPTION_LENGTH,
  MAX_NAME_LENGTH,
  PLACEHOLDERS,
  type Design,
} from "@/lib/certificates/design";
import {
  COURSE_DETAIL_LIMITS,
  splitLines,
  splitTopics,
  type CourseDetails,
} from "@/lib/certificates/course-details";
import { certificatePlugins } from "@/lib/certificates/plugins";

type Status = { tone: "info" | "error"; text: string } | null;

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

/** Editor für eine Vorlage: Name, Angaben für die Zertifikatsseite und die Gestaltung mit pdfme. */
export function TemplateEditor(props: {
  id: string;
  name: string;
  description: string;
  details: CourseDetails;
  design: Design;
}) {
  const container = useRef<HTMLDivElement>(null);
  const designer = useRef<Designer | null>(null);
  const initialDesign = useRef(props.design);
  const [name, setName] = useState(props.name);
  const [description, setDescription] = useState(props.description);
  const [outcomes, setOutcomes] = useState(props.details.learningOutcomes.join("\n"));
  const [topics, setTopics] = useState(props.details.topics.join(", "));
  const [criteria, setCriteria] = useState(props.details.criteria);
  const [format, setFormat] = useState(props.details.format);
  const [workload, setWorkload] = useState(props.details.workload);
  const [ects, setEcts] = useState(
    props.details.ects === null ? "" : String(props.details.ects).replace(".", ","),
  );
  const [ready, setReady] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<Status>(null);

  useEffect(() => {
    let cancelled = false;
    // Der Editor braucht den Browser und ist groß: erst hier nachladen.
    import("@pdfme/ui").then(({ Designer }) => {
      if (cancelled || !container.current) return;
      const instance = new Designer({
        domContainer: container.current,
        template: initialDesign.current,
        plugins: certificatePlugins,
        options: {
          lang: "de",
          theme: { token: { colorPrimary: "#1f7fc0" } },
        },
      });
      instance.onChangeTemplate(() => setDirty(true));
      designer.current = instance;
      setReady(true);
    });
    return () => {
      cancelled = true;
      designer.current?.destroy();
      designer.current = null;
    };
  }, []);

  // Warnung beim Verlassen der Seite mit ungespeicherten Änderungen.
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  async function save() {
    if (!designer.current) return;
    setBusy(true);
    setStatus(null);
    try {
      const response = await fetch(`/admin/vorlagen/${props.id}/save`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          description,
          details: {
            learningOutcomes: splitLines(outcomes),
            topics: splitTopics(topics),
            criteria,
            format,
            workload,
            ects,
          },
          design: designer.current.getTemplate(),
        }),
      });
      if (response.ok) {
        setDirty(false);
        setStatus({ tone: "info", text: "Gespeichert." });
      } else {
        setStatus({ tone: "error", text: (await response.text()) || "Speichern fehlgeschlagen." });
      }
    } catch {
      setStatus({ tone: "error", text: "Keine Verbindung zum Server." });
    } finally {
      setBusy(false);
    }
  }

  async function preview() {
    if (!designer.current) return;
    // Das Fenster sofort öffnen: Nach dem Warten würde der Browser es blockieren.
    const target = window.open("", "_blank");
    setBusy(true);
    setStatus(null);
    try {
      const response = await fetch(`/admin/vorlagen/${props.id}/pdf`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(designer.current.getTemplate()),
      });
      if (!response.ok) {
        target?.close();
        setStatus({ tone: "error", text: (await response.text()) || "Vorschau fehlgeschlagen." });
        return;
      }
      const url = URL.createObjectURL(await response.blob());
      if (target) target.location.href = url;
      else window.location.href = url;
    } catch {
      target?.close();
      setStatus({ tone: "error", text: "Keine Verbindung zum Server." });
    } finally {
      setBusy(false);
    }
  }

  async function importPdf(file: File | undefined) {
    if (!file || !designer.current) return;
    try {
      const basePdf = await readAsDataUrl(file);
      designer.current.updateTemplate({ ...designer.current.getTemplate(), basePdf });
      setDirty(true);
      setStatus({ tone: "info", text: `„${file.name}“ ist jetzt der Hintergrund.` });
    } catch {
      setStatus({ tone: "error", text: "Die Datei konnte nicht gelesen werden." });
    }
  }

  /** Übernimmt eine Gestaltung aus einer Datei (das Format von pdfme, wie es auch gespeichert wird). */
  async function importDesign(file: File | undefined) {
    if (!file || !designer.current) return;
    try {
      designer.current.updateTemplate(JSON.parse(await file.text()));
      setDirty(true);
      setStatus({
        tone: "info",
        text: `Gestaltung aus „${file.name}“ übernommen. Sie gilt erst nach dem Speichern.`,
      });
    } catch {
      setStatus({ tone: "error", text: "Die Datei enthält keine gültige Gestaltung." });
    }
  }

  /** Für Eingabefelder: Wert übernehmen und als ungespeichert markieren. */
  function edit(set: (value: string) => void) {
    return (event: { target: { value: string } }) => {
      set(event.target.value);
      setDirty(true);
    };
  }

  const button =
    "rounded-md border border-border px-3 py-1.5 text-sm hover:bg-primary/10 disabled:opacity-50";
  const input =
    "rounded-md border border-border bg-background px-3 py-1.5 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/30";

  return (
    <div className="flex h-screen flex-col">
      <header className="border-b border-border px-4 py-2">
        <div className="flex flex-wrap items-center gap-3">
          {/* Bewusst ein normaler Link: Nur so greift die Warnung bei ungespeicherten Änderungen. */}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a href="/admin/vorlagen" className="text-sm text-primary-strong underline underline-offset-2">
            ← Vorlagen
          </a>
          <label className="flex items-center gap-2 text-sm">
            <span className="sr-only">Name der Vorlage</span>
            <input
              className={`${input} w-64`}
              value={name}
              maxLength={MAX_NAME_LENGTH}
              onChange={(event) => {
                setName(event.target.value);
                setDirty(true);
              }}
            />
          </label>
          <button
            type="button"
            className="rounded-md bg-primary-strong px-3 py-1.5 text-sm font-medium text-white hover:brightness-95 disabled:opacity-50"
            disabled={!ready || busy}
            onClick={save}
          >
            Speichern
          </button>
          <button type="button" className={button} disabled={!ready || busy} onClick={preview}>
            Vorschau als PDF
          </button>
          <label className={`${button} cursor-pointer`}>
            PDF als Hintergrund
            <input
              type="file"
              accept="application/pdf"
              className="sr-only"
              disabled={!ready}
              onChange={(event) => {
                void importPdf(event.target.files?.[0]);
                event.target.value = "";
              }}
            />
          </label>
          <label className={`${button} cursor-pointer`}>
            Gestaltung importieren
            <input
              type="file"
              accept="application/json,.json"
              className="sr-only"
              disabled={!ready}
              onChange={(event) => {
                void importDesign(event.target.files?.[0]);
                event.target.value = "";
              }}
            />
          </label>
          <span
            role="status"
            className={`text-sm ${status?.tone === "error" ? "text-red-700" : "text-muted"}`}
          >
            {status?.text ??
              (!ready ? "Editor wird geladen …" : dirty ? "Ungespeicherte Änderungen" : "")}
          </span>
          <form
            method="post"
            action={`/admin/vorlagen/${props.id}/delete`}
            className="ml-auto"
            onSubmit={(event) => {
              if (!window.confirm(`Vorlage „${name}“ endgültig löschen?`)) event.preventDefault();
              else setDirty(false);
            }}
          >
            <button type="submit" className="text-sm text-red-700 underline underline-offset-2">
              Löschen
            </button>
          </form>
        </div>

        <details className="mt-2 text-sm">
          <summary className="cursor-pointer text-muted">
            Angaben für die Zertifikatsseite und Platzhalter
          </summary>
          <div className="max-h-[60vh] overflow-y-auto py-3">
            <p className="text-muted">
              Diese Angaben stehen auf der öffentlichen Zertifikatsseite und im Open Badge, nicht
              im PDF. Alle sind freiwillig. Eine Kohorte übernimmt sie mit dem ersten Zertifikat.
            </p>
            <div className="mt-3 grid gap-x-6 gap-y-4 md:grid-cols-2">
              <label className="block">
                <span className="font-medium">Kurzbeschreibung</span>
                <textarea
                  className={`${input} mt-1.5 block h-28 w-full`}
                  value={description}
                  maxLength={MAX_DESCRIPTION_LENGTH}
                  onChange={edit(setDescription)}
                />
                <span className="mt-1 block text-muted">
                  Worum es in der Weiterbildung geht, in wenigen Sätzen.
                </span>
              </label>
              <label className="block">
                <span className="font-medium">Lernziele</span>
                <textarea
                  className={`${input} mt-1.5 block h-28 w-full`}
                  value={outcomes}
                  placeholder={"Generative KI im Arbeitsalltag einsetzen\nRisiken und Rechtslage einschätzen"}
                  onChange={edit(setOutcomes)}
                />
                <span className="mt-1 block text-muted">
                  Eines pro Zeile, höchstens {COURSE_DETAIL_LIMITS.learningOutcomes.items}.
                </span>
              </label>
              <label className="block">
                <span className="font-medium">Leistungsnachweis</span>
                <textarea
                  className={`${input} mt-1.5 block h-20 w-full`}
                  value={criteria}
                  maxLength={COURSE_DETAIL_LIMITS.criteria}
                  placeholder="Übungen und Abschlussprojekt, mindestens 80 % Anwesenheit"
                  onChange={edit(setCriteria)}
                />
                <span className="mt-1 block text-muted">
                  Was jemand für das Zertifikat geleistet haben muss.
                </span>
              </label>
              <label className="block">
                <span className="font-medium">Themen</span>
                <textarea
                  className={`${input} mt-1.5 block h-20 w-full`}
                  value={topics}
                  placeholder="Sprachmodelle, Prompting, Ethik und Recht"
                  onChange={edit(setTopics)}
                />
                <span className="mt-1 block text-muted">
                  Schlagworte, getrennt durch Komma, höchstens{" "}
                  {COURSE_DETAIL_LIMITS.topics.items}.
                </span>
              </label>
              <label className="block">
                <span className="font-medium">Format</span>
                <input
                  className={`${input} mt-1.5 block w-full`}
                  value={format}
                  maxLength={COURSE_DETAIL_LIMITS.format}
                  placeholder="Projektseminar in Präsenz"
                  onChange={edit(setFormat)}
                />
              </label>
              <div className="flex gap-3">
                <label className="block w-24 shrink-0">
                  <span className="font-medium">ECTS</span>
                  <input
                    className={`${input} mt-1.5 block w-full`}
                    value={ects}
                    inputMode="decimal"
                    placeholder="2,5"
                    onChange={edit(setEcts)}
                  />
                </label>
                <label className="block min-w-0 flex-1">
                  <span className="font-medium">Weiterer Umfang</span>
                  <input
                    className={`${input} mt-1.5 block w-full`}
                    value={workload}
                    maxLength={COURSE_DETAIL_LIMITS.workload}
                    placeholder="2 SWS, 60 Stunden"
                    onChange={edit(setWorkload)}
                  />
                </label>
              </div>
            </div>

            <p className="mt-5 font-medium">Platzhalter im PDF</p>
            <p className="mt-1 text-muted">
              In einem Feld „Text mit Platzhaltern“ werden sie beim Ausstellen ersetzt.
            </p>
            <dl className="mt-2 space-y-1">
              {PLACEHOLDERS.map((placeholder) => (
                <div key={placeholder.key} className="flex gap-3">
                  <dt className="w-24 font-mono">{`{${placeholder.key}}`}</dt>
                  <dd className="text-muted">{placeholder.label}</dd>
                </div>
              ))}
            </dl>
          </div>
        </details>
      </header>
      <div ref={container} className="min-h-0 flex-1" />
    </div>
  );
}
