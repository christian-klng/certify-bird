"use client";

import { useState } from "react";

/** Kopiert die Adresse der Seite, damit sie sich leicht weitergeben lässt. */
export function CopyLinkButton() {
  const [state, setState] = useState<"idle" | "copied" | { failed: string }>("idle");

  async function copy() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setState("copied");
      setTimeout(() => setState("idle"), 2000);
    } catch {
      // Manche Browser verweigern die Zwischenablage. Dann steht die Adresse
      // markiert zum Kopieren da.
      setState({ failed: window.location.href });
    }
  }

  return (
    <div>
      <button
        type="button"
        onClick={copy}
        className="w-full rounded-md border border-border px-3 py-2 text-sm hover:bg-primary/10 focus:outline-none focus:ring-2 focus:ring-primary/50"
      >
        <span aria-live="polite">{state === "copied" ? "Adresse kopiert" : "Adresse kopieren"}</span>
      </button>
      {typeof state === "object" && (
        <label className="mt-2 block text-xs text-muted">
          Bitte selbst kopieren:
          <input
            readOnly
            autoFocus
            value={state.failed}
            onFocus={(event) => event.currentTarget.select()}
            className="mt-1 block w-full rounded-md border border-border bg-background px-2 py-1.5 font-mono text-xs text-foreground"
          />
        </label>
      )}
    </div>
  );
}
