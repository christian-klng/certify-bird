"use client";

import { useState, type ReactNode } from "react";

const link = "text-sm text-primary-strong underline underline-offset-2 hover:no-underline";

/**
 * Eine Zeile in den Personenlisten einer Kohorte. „Name ändern“ blendet unter
 * der Zeile ein kleines Formular ein; die Zeile selbst bleibt stehen, damit
 * etwa das Kästchen fürs Ausstellen erhalten bleibt.
 */
export function PersonRow(props: {
  name: string;
  /** Ziel des Formulars, das den Namen speichert. */
  renameAction: string;
  /** Höchstlänge des Namens (MAX_RECIPIENT_NAME_LENGTH, hier nicht importiert: die Datei braucht node:crypto). */
  maxLength: number;
  /** Linker Teil der Zeile: Name, E-Mail-Adresse, Stand. */
  children: ReactNode;
  /** Weitere Aktionen rechts, z. B. PDF oder Löschen. */
  actions?: ReactNode;
}) {
  const [editing, setEditing] = useState(false);

  return (
    <li className="flex flex-wrap items-baseline gap-x-4 gap-y-2 py-3">
      {props.children}
      {!editing && (
        <button type="button" className={link} onClick={() => setEditing(true)}>
          Name ändern
        </button>
      )}
      {props.actions}
      {editing && (
        <form
          method="post"
          action={props.renameAction}
          className="flex w-full flex-wrap items-center gap-2"
        >
          <label className="min-w-0 flex-1">
            <span className="sr-only">Neuer Name</span>
            <input
              name="name"
              defaultValue={props.name}
              required
              maxLength={props.maxLength}
              autoFocus
              onFocus={(event) => event.currentTarget.select()}
              className="block w-full rounded-md border border-border bg-background px-3 py-1.5 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/30"
            />
          </label>
          <button
            type="submit"
            className="rounded-md bg-primary-strong px-3 py-1.5 text-sm font-medium text-white hover:brightness-95"
          >
            Speichern
          </button>
          <button type="button" className={link} onClick={() => setEditing(false)}>
            Abbrechen
          </button>
        </form>
      )}
    </li>
  );
}
