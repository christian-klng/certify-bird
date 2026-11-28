"use client";

import { useEffect } from "react";

/** So lange gilt ein Anmeldelink; danach lohnt das Warten nicht mehr. */
const WAIT_MS = 15 * 60 * 1000;
const INTERVAL_MS = 3000;

/**
 * Wartet im Tab, in dem der Anmeldelink angefordert wurde, bis in diesem
 * Browser eine neue Sitzung entsteht, und geht dann weiter. So muss niemand
 * im Fenster weiterarbeiten, das der Webmailer geöffnet hat; dort
 * funktionieren keine Formulare.
 *
 * Nur eine neue Sitzung zählt: War der Browser schon angemeldet, etwa mit
 * einer anderen Adresse, geht es erst weiter, wenn der Link eingelöst ist.
 */
export function WaitForLogin() {
  useEffect(() => {
    const deadline = Date.now() + WAIT_MS;
    let done = false;
    /** Sitzung beim ersten Abruf; undefined, solange der noch aussteht. */
    let initial: string | null | undefined;

    async function check() {
      if (done) return;
      if (Date.now() > deadline) {
        stop();
        return;
      }
      try {
        const response = await fetch("/login/status", { cache: "no-store" });
        if (!response.ok) return;
        const { session, target } = (await response.json()) as {
          session?: unknown;
          target?: unknown;
        };
        const current = typeof session === "string" ? session : null;
        if (initial === undefined) {
          initial = current;
          return;
        }
        if (
          current !== null &&
          current !== initial &&
          typeof target === "string" &&
          target.startsWith("/") &&
          !target.startsWith("//")
        ) {
          stop();
          window.location.assign(target);
        }
      } catch {
        // Netz kurz weg: beim nächsten Durchlauf noch einmal.
      }
    }

    // Hintergrund-Tabs bremst der Browser; beim Zurückkehren sofort prüfen.
    function onVisible() {
      if (document.visibilityState === "visible") void check();
    }

    void check();
    const timer = window.setInterval(check, INTERVAL_MS);
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);

    function stop() {
      done = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
    }

    return stop;
  }, []);

  return null;
}
