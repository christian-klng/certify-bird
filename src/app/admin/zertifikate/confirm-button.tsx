"use client";

/**
 * Absende-Knopf, der vorher nachfragt. Ohne `tone` rot wie fürs Löschen,
 * mit "neutral" als gewöhnlicher Knopf.
 */
export function ConfirmButton(props: {
  question: string;
  children: React.ReactNode;
  tone?: "danger" | "neutral";
}) {
  return (
    <button
      type="submit"
      className={
        props.tone === "neutral"
          ? "rounded-md border border-border px-3 py-1.5 text-sm hover:bg-primary/10"
          : "text-sm text-red-700 underline underline-offset-2 hover:no-underline"
      }
      onClick={(event) => {
        if (!window.confirm(props.question)) event.preventDefault();
      }}
    >
      {props.children}
    </button>
  );
}
