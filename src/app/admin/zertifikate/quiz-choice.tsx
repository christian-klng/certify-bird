"use client";

import { useState } from "react";

const select =
  "block w-full max-w-md rounded-md border border-border bg-background px-3 py-1.5 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/30";

/**
 * Setzt, wechselt oder entfernt das Quiz einer bestehenden Kohorte. Fragt vorher
 * nach, wenn Eingetragene davon betroffen sind.
 */
export function QuizChoice(props: {
  action: string;
  /** Das Quiz, auf das die Kohorte verweist; "" ohne Quiz. */
  current: string;
  /** Die Kohorte hat ein Quiz, das nicht mehr zur Auswahl steht (gelöscht oder ohne Fragen). */
  orphaned: boolean;
  quizzes: { id: string; name: string }[];
  /** Zahl der Eingetragenen ohne Zertifikat. */
  waiting: number;
}) {
  const initial = props.orphaned ? "keep" : props.current;
  const [choice, setChoice] = useState(initial);
  const hadQuiz = props.orphaned || props.current !== "";

  function question(): string | null {
    if (props.waiting === 0) return null;
    const people = props.waiting === 1 ? "Eine Person ist" : `${props.waiting} Personen sind`;
    if (choice === "") {
      return `${people} noch ohne Zertifikat. Ohne Quiz stellst du ihnen die Zertifikate selbst aus; Einladungen, Fristen und Versuche verfallen. Quiz entfernen?`;
    }
    return hadQuiz
      ? `${people} noch ohne Zertifikat. Ihre bisherigen Versuche zählen nicht mehr; Einladungen und Fristen bleiben. Quiz übernehmen?`
      : `${people} noch ohne Zertifikat. Sie müssen dann das Quiz bestehen und werden mit der nächsten Benachrichtigung dazu eingeladen. Quiz übernehmen?`;
  }

  return (
    <form
      method="post"
      action={props.action}
      className="mt-3 flex flex-wrap items-center gap-3"
      onSubmit={(event) => {
        const text = question();
        if (text && !window.confirm(text)) event.preventDefault();
      }}
    >
      <select
        name="quizId"
        aria-label="Quiz der Kohorte"
        className={select}
        value={choice}
        onChange={(event) => setChoice(event.target.value)}
      >
        <option value="">Ohne Quiz: Du stellst die Zertifikate selbst aus</option>
        {props.orphaned && (
          <option value="keep">Bisherige Fassung behalten</option>
        )}
        {props.quizzes.map((quiz) => (
          <option key={quiz.id} value={quiz.id}>
            Quiz „{quiz.name}“ muss bestanden werden
          </option>
        ))}
      </select>
      <button
        type="submit"
        disabled={choice === "keep" || (choice === "" && !hadQuiz)}
        className="rounded-md border border-border px-3 py-1.5 text-sm hover:bg-primary/10 disabled:opacity-50"
      >
        {choice !== "" && choice === props.current ? "Neueste Fassung übernehmen" : "Übernehmen"}
      </button>
    </form>
  );
}
