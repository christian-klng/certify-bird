import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { Heading, Notice, TextLink, WidePage } from "@/components/ui";
import { lastLogins } from "@/lib/auth/login";
import { getCurrentMember } from "@/lib/auth/request";
import { formatPeriod } from "@/lib/certificates/course-details";
import { findIssuance } from "@/lib/certificates/issuances";
import { formatIssueDate, MAX_RECIPIENT_NAME_LENGTH } from "@/lib/certificates/recipients";
import {
  attemptsLeft,
  formatQuizDeadline,
  neededCorrect,
  QUIZ_DAYS,
  quizDeadlinePassed,
} from "@/lib/quizzes/quiz";
import { issuanceQuiz, listQuizzes, quizContent } from "@/lib/quizzes/store";
import { ConfirmButton } from "../confirm-button";
import { IssueForm } from "../issue-form";
import { PersonRow } from "../person-row";
import { QuizChoice } from "../quiz-choice";

export const metadata = { title: "Kohorte – Certify Bird", robots: "noindex" };

export default function IssuancePage(props: PageProps<"/admin/zertifikate/[id]">) {
  return (
    <WidePage>
      <Suspense fallback={null}>
        <Issuance params={props.params} searchParams={props.searchParams} />
      </Suspense>
    </WidePage>
  );
}

async function Issuance(props: {
  params: PageProps<"/admin/zertifikate/[id]">["params"];
  searchParams: PageProps<"/admin/zertifikate/[id]">["searchParams"];
}) {
  const member = await getCurrentMember();
  if (!member) redirect("/login");
  const { id } = await props.params;
  const query = await props.searchParams;
  const [issuance, allQuizzes] = await Promise.all([
    findIssuance(member.organization.id, id),
    listQuizzes(member.organization.id),
  ]);
  if (!issuance) notFound();
  const signedInAt = await lastLogins(
    member.organization.id,
    issuance.certificates.map((c) => c.recipientEmail),
  );
  // Nur Quizzes mit Fragen lassen sich einer Kohorte zuordnen.
  const quizzes = allQuizzes
    .filter((q) => quizContent(q).questions.length > 0)
    .map((q) => ({ id: q.id, name: q.name }));
  const now = new Date();
  const base = `/admin/zertifikate/${issuance.id}`;
  const count = issuance.certificates.length;
  const published = issuance.certificates.filter((c) => c.publishedAt).length;
  const views = issuance.certificates.reduce((sum, c) => sum + c.viewCount, 0);
  const quiz = issuanceQuiz(issuance);
  // Die Kohorte hat ein Quiz, das so nicht mehr zur Auswahl steht (gelöscht oder ohne Fragen).
  const quizOrphaned = quiz !== null && !quizzes.some((q) => q.id === issuance.quizRef?.id);
  const candidates = issuance.candidates;
  // In Kohorten ohne Quiz erfahren Eingetragene erst mit dem Zertifikat davon.
  const invitable = quiz ? candidates : [];
  const people = count + invitable.length;
  const pending =
    issuance.certificates.filter((c) => !c.notifiedAt).length +
    invitable.filter((c) => !c.notifiedAt).length;
  const failed =
    issuance.certificates.filter((c) => !c.notifiedAt && c.notifyFailedAt).length +
    invitable.filter((c) => !c.notifiedAt && c.notifyFailedAt).length;
  const issuedOnValue = issuance.issuedOn.toISOString().slice(0, 10);

  return (
    <>
      <p className="text-sm">
        <TextLink href="/admin/zertifikate">← Kohorten</TextLink>
      </p>
      <Heading
        title={issuance.courseTitle}
        text={`Kohorte von ${issuance.issuerName}${
          issuance.template ? `, Vorlage „${issuance.template.name}“` : ""
        }. ${count > 0 ? "Ausgestellt am" : "Ausstellungsdatum"} ${formatIssueDate(issuance.issuedOn)}.`}
      />
      {"created" in query && (
        <Notice>
          Die Kohorte ist angelegt.{" "}
          {quiz
            ? "Wer eingetragen ist, bekommt sein Zertifikat, sobald das Quiz bestanden ist."
            : "Zertifikate stellst du aus, wenn es so weit ist."}
        </Notice>
      )}
      {"added" in query && <Notice>Die Personen sind eingetragen.</Notice>}
      {typeof query.issued === "string" && (
        <Notice>
          {query.issued === "1"
            ? "Ein Zertifikat wurde ausgestellt."
            : `${query.issued} Zertifikate wurden ausgestellt.`}{" "}
          Die Personen wissen davon erst, wenn du sie benachrichtigst.
        </Notice>
      )}
      {query.error === "nobody" && (
        <Notice tone="error">Bitte kreuze mindestens eine Person an.</Notice>
      )}
      {query.error === "date" && (
        <Notice tone="error">Bitte wähle ein gültiges Ausstellungsdatum.</Notice>
      )}
      {query.error === "quiz" && (
        <Notice tone="error">
          Diese Kohorte verlangt ein Quiz. Zertifikate entstehen hier nur durch Bestehen.
        </Notice>
      )}
      {typeof query.notified === "string" && (
        <Notice tone={query.failed === "0" ? "info" : "error"}>
          {query.notified} {query.notified === "1" ? "Person wurde" : "Personen wurden"}{" "}
          benachrichtigt.
          {query.failed !== "0" &&
            ` Bei ${query.failed} hat der Versand nicht geklappt; du kannst es erneut versuchen.`}
        </Notice>
      )}
      {query.error === "mail" && (
        <Notice tone="error">Die Benachrichtigungen konnten nicht verschickt werden.</Notice>
      )}
      {"removed" in query && <Notice>Das Zertifikat wurde gelöscht.</Notice>}
      {"candidateRemoved" in query && <Notice>Die Person wurde ausgetragen.</Notice>}
      {"attemptsReset" in query && <Notice>Die Person kann das Quiz wieder versuchen.</Notice>}

      {query.error === "no-quiz" && <Notice tone="error">Das Quiz gibt es nicht mehr.</Notice>}
      {query.error === "empty-quiz" && (
        <Notice tone="error">Das Quiz hat noch keine Fragen.</Notice>
      )}
      {"quizSet" in query && (
        <Notice>
          Die Kohorte verlangt jetzt das Quiz in seiner aktuellen Fassung.
          {invitable.some((c) => !c.notifiedAt) &&
            " Wer noch nicht eingeladen ist, bekommt die Einladung mit der nächsten Benachrichtigung."}
        </Notice>
      )}
      {"quizRemoved" in query && (
        <Notice>Die Kohorte verlangt kein Quiz mehr. Zertifikate stellst du selbst aus.</Notice>
      )}
      {"periodSet" in query && <Notice>Der Zeitraum ist gespeichert.</Notice>}
      {"renamed" in query && <Notice>Der Name ist geändert.</Notice>}
      {query.error === "name" && (
        <Notice tone="error">Bitte gib einen Namen mit höchstens {MAX_RECIPIENT_NAME_LENGTH} Zeichen ein.</Notice>
      )}
      {"refreshed" in query && (
        <Notice>
          Die Kohorte zeigt jetzt den aktuellen Namen des Anbieters und den aktuellen Stand der
          Vorlage. Adressen und Freigaben der Zertifikate sind unverändert.
        </Notice>
      )}
      {"refreshedName" in query && (
        <Notice>
          Die Kohorte zeigt jetzt den aktuellen Namen des Anbieters. Die Vorlage gibt es nicht
          mehr; Gestaltung und Angaben sind deshalb geblieben.
        </Notice>
      )}
      {query.error === "period" && (
        <Notice tone="error">
          Bitte gib den Zeitraum als gültiges Datum an; das Ende darf nicht vor dem Anfang liegen.
        </Notice>
      )}
      {query.error === "period-issued" && (
        <Notice tone="error">
          Die Kohorte hat schon Zertifikate. Der Zeitraum lässt sich nicht mehr ändern.
        </Notice>
      )}
      {"deadlineExtended" in query && (
        <Notice>
          Die Frist ist verlängert. Die Person bekommt dazu keine E-Mail; sag ihr bitte Bescheid.
        </Notice>
      )}

      <section className="mt-6 rounded-md border border-border px-4 py-3">
        <p className="text-sm">
          {quiz ? (
            <>
              <span className="font-medium">Mit Quiz:</span> {quiz.questions.length}{" "}
              {quiz.questions.length === 1 ? "Frage" : "Fragen"}, bestanden ab{" "}
              {neededCorrect(quiz)} richtigen,{" "}
              {quiz.maxAttempts === null
                ? "beliebig viele Versuche"
                : quiz.maxAttempts === 1
                  ? "ein Versuch"
                  : `${quiz.maxAttempts} Versuche`}
              , {QUIZ_DAYS} Tage Zeit ab der Einladung.{" "}
              {issuance.quizRef && (
                <TextLink href={`/admin/quizzes/${issuance.quizRef.id}`}>
                  Quiz „{issuance.quizRef.name}“
                </TextLink>
              )}
            </>
          ) : (
            <>
              <span className="font-medium">Ohne Quiz.</span> Mit Quiz bekommen die
              Teilnehmenden zuerst eine Einladung dazu und ihr Zertifikat von selbst, sobald sie
              es bestanden haben.
            </>
          )}
        </p>
        {quizzes.length > 0 || quiz ? (
          <QuizChoice
            action={`${base}/quiz`}
            current={quiz && !quizOrphaned ? (issuance.quizRef?.id ?? "") : ""}
            orphaned={quizOrphaned}
            quizzes={quizzes}
            waiting={candidates.length}
          />
        ) : (
          <p className="mt-2 text-sm text-muted">
            Lege zuerst unter <TextLink href="/admin/quizzes">Quizzes</TextLink> ein Quiz mit
            Fragen an.
          </p>
        )}
        <p className="mt-2 text-sm text-muted">
          Ausgestellte Zertifikate bleiben, wie sie sind.
        </p>
      </section>

      <section className="mt-4 rounded-md border border-border px-4 py-3 text-sm">
        <p>
          <span className="font-medium">Zeitraum:</span>{" "}
          {formatPeriod(issuance.startsOn, issuance.endsOn) || "keine Angabe"}
        </p>
        {count === 0 ? (
          <form
            method="post"
            action={`${base}/zeitraum`}
            className="mt-2 flex flex-wrap items-center gap-2"
          >
            <input
              type="date"
              name="startsOn"
              aria-label="Beginn"
              defaultValue={issuance.startsOn?.toISOString().slice(0, 10)}
              className="rounded-md border border-border bg-background px-3 py-1.5 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/30"
            />
            <span className="text-muted">bis</span>
            <input
              type="date"
              name="endsOn"
              aria-label="Ende"
              defaultValue={issuance.endsOn?.toISOString().slice(0, 10)}
              className="rounded-md border border-border bg-background px-3 py-1.5 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/30"
            />
            <button
              type="submit"
              className="rounded-md border border-border px-3 py-1.5 text-sm hover:bg-primary/10"
            >
              Zeitraum speichern
            </button>
          </form>
        ) : null}
        <p className="mt-2 text-muted">
          Der Zeitraum steht auf der öffentlichen Zertifikatsseite, dazu Beschreibung, Lernziele,
          Themen, Leistungsnachweis und Umfang aus{" "}
          {issuance.template ? (
            <TextLink href={`/admin/vorlagen/${issuance.template.id}`}>der Vorlage</TextLink>
          ) : (
            "der Vorlage"
          )}
          .{" "}
          {count === 0
            ? "Mit dem ersten Zertifikat stehen diese Angaben und der Name des Anbieters fest."
            : "Sie stehen fest, seit das erste Zertifikat ausgestellt ist."}
        </p>
        {count > 0 && (
          <form method="post" action={`${base}/aktualisieren`} className="mt-3">
            <ConfirmButton
              tone="neutral"
              question={`Für alle ${count} Zertifikate dieser Kohorte den aktuellen Namen des Anbieters und den aktuellen Stand der Vorlage übernehmen? Adressen und Freigaben bleiben.`}
            >
              Aktuelle Angaben übernehmen
            </ConfirmButton>
            <span className="mt-1.5 block text-muted">
              Für Korrekturen: Name des Anbieters, Gestaltung, Beschreibung und Kursangaben werden
              neu übernommen. Adressen und Freigaben der Zertifikate bleiben.
            </span>
          </form>
        )}
      </section>

      {pending > 0 && (
        <form
          method="post"
          action={`${base}/notify`}
          className="mt-6 rounded-md border border-border px-4 py-3"
        >
          <p className="text-sm">
            {pending < people
              ? `${pending} von ${people} Teilnehmenden wurden noch nicht benachrichtigt.`
              : invitable.length > 0
                ? "Die Teilnehmenden wissen noch nichts von ihrem Quiz."
                : "Die Teilnehmenden wissen noch nichts von ihrem Zertifikat."}{" "}
            Sie bekommen eine E-Mail mit einem persönlichen Anmeldelink.
          </p>
          {failed > 0 && (
            <p className="mt-2 text-sm text-red-700">
              {failed === 1
                ? "Bei einer Person ist der letzte Versand fehlgeschlagen."
                : `Bei ${failed} Personen ist der letzte Versand fehlgeschlagen.`}{" "}
              Den Grund siehst du unten in der Liste.
            </p>
          )}
          <button
            type="submit"
            className="mt-3 rounded-md bg-primary-strong px-3 py-1.5 text-sm font-medium text-white hover:brightness-95"
          >
            {pending} {pending === 1 ? "Person" : "Personen"} benachrichtigen
          </button>
        </form>
      )}

      {!quiz && (
        <>
          <h2 className="mt-8 text-base font-semibold">Eingetragen, noch ohne Zertifikat</h2>
          {candidates.length === 0 ? (
            <p className="mt-2 text-sm text-muted">
              {count === 0
                ? "Noch ist niemand eingetragen. Unten kannst du Teilnehmende eintragen."
                : "Alle Eingetragenen haben ihr Zertifikat."}
            </p>
          ) : (
            <>
              <ul className="mt-3 divide-y divide-border border-y border-border">
                {candidates.map((candidate) => (
                  <PersonRow
                    key={candidate.id}
                    name={candidate.name}
                    maxLength={MAX_RECIPIENT_NAME_LENGTH}
                    renameAction={`${base}/kandidaten/${candidate.id}/name`}
                    actions={
                      <form method="post" action={`${base}/kandidaten/${candidate.id}/delete`}>
                        <ConfirmButton question={`${candidate.name} aus dieser Kohorte austragen?`}>
                          Austragen
                        </ConfirmButton>
                      </form>
                    }
                  >
                    <label className="flex min-w-0 flex-1 items-baseline gap-3">
                      {/* Gehört zum Formular unten; so bleibt „Austragen" ein eigenes Formular. */}
                      <input
                        type="checkbox"
                        form="issue"
                        name="candidate"
                        value={candidate.id}
                        defaultChecked
                        className="translate-y-0.5"
                      />
                      <span className="min-w-0">
                        <span className="block truncate">{candidate.name}</span>
                        <span className="block truncate text-sm text-muted">{candidate.email}</span>
                      </span>
                    </label>
                  </PersonRow>
                ))}
              </ul>
              <form
                id="issue"
                method="post"
                action={`${base}/ausstellen`}
                className="mt-4 rounded-md border border-border px-4 py-3"
              >
                <p className="text-sm">
                  Wer angekreuzt ist, bekommt ein Zertifikat. Die Übrigen bleiben eingetragen.
                </p>
                {count === 0 ? (
                  <label className="mt-3 block text-sm">
                    <span className="font-medium">Ausstellungsdatum</span>
                    <input
                      type="date"
                      name="issuedOn"
                      required
                      defaultValue={issuedOnValue}
                      className="mt-1.5 block rounded-md border border-border bg-background px-3 py-1.5 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/30"
                    />
                    <span className="mt-1.5 block text-muted">
                      Gilt für alle Zertifikate dieser Kohorte. Mit dem ersten Zertifikat steht
                      auch fest, wie die Vorlage aussieht.
                    </span>
                  </label>
                ) : (
                  <p className="mt-2 text-sm text-muted">
                    Datum und Gestaltung sind die der schon ausgestellten Zertifikate:{" "}
                    {formatIssueDate(issuance.issuedOn)}.
                  </p>
                )}
                <button
                  type="submit"
                  className="mt-3 rounded-md bg-primary-strong px-3 py-1.5 text-sm font-medium text-white hover:brightness-95"
                >
                  Zertifikate für Angekreuzte ausstellen
                </button>
              </form>
            </>
          )}
          <h2 className="mt-8 text-base font-semibold">Zertifikate</h2>
        </>
      )}

      {quiz && (
        <>
          <h2 className="mt-8 text-base font-semibold">Quiz noch offen</h2>
          {candidates.length === 0 ? (
            <p className="mt-2 text-sm text-muted">Niemand muss das Quiz noch bestehen.</p>
          ) : (
            <ul className="mt-3 divide-y divide-border border-y border-border">
              {candidates.map((candidate) => {
                const left = attemptsLeft(quiz, candidate.attempts);
                const candidateBase = `${base}/kandidaten/${candidate.id}`;
                const deadline = candidate.quizDeadline;
                const expired = quizDeadlinePassed(deadline, now);
                return (
                  <PersonRow
                    key={candidate.id}
                    name={candidate.name}
                    maxLength={MAX_RECIPIENT_NAME_LENGTH}
                    renameAction={`${candidateBase}/name`}
                    actions={
                      <>
                        {deadline && (
                          <form method="post" action={`${candidateBase}/extend`}>
                            <button
                              type="submit"
                              title={`${QUIZ_DAYS} Tage mehr, ab ${expired ? "jetzt" : "der bisherigen Frist"}`}
                              className="text-sm text-primary-strong underline underline-offset-2 hover:no-underline"
                            >
                              Frist verlängern
                            </button>
                          </form>
                        )}
                        {candidate.attempts > 0 && quiz.maxAttempts !== null && (
                          <form method="post" action={`${candidateBase}/reset`}>
                            <button
                              type="submit"
                              className="text-sm text-primary-strong underline underline-offset-2 hover:no-underline"
                            >
                              Versuche zurücksetzen
                            </button>
                          </form>
                        )}
                        <form method="post" action={`${candidateBase}/delete`}>
                          <ConfirmButton
                            question={`${candidate.name} aus dieser Kohorte austragen?`}
                          >
                            Austragen
                          </ConfirmButton>
                        </form>
                      </>
                    }
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate">{candidate.name}</span>
                      <span className="block truncate text-sm text-muted">
                        {candidate.email}
                      </span>
                      <span className="block text-sm text-muted">
                        {candidate.attempts === 0 ? (
                          <NotifyStatus
                            notifiedAt={candidate.notifiedAt}
                            failedAt={candidate.notifyFailedAt}
                            error={candidate.notifyError}
                            done="eingeladen"
                            pending="noch nicht eingeladen"
                          />
                        ) : (
                          `${candidate.attempts} ${candidate.attempts === 1 ? "Versuch" : "Versuche"}, zuletzt ${candidate.lastCorrect} von ${candidate.lastTotal} richtig`
                        )}
                        {left === 0 && " · keine Versuche mehr"}
                        {deadline &&
                          (expired ? (
                            <span className="text-red-700"> · Frist abgelaufen</span>
                          ) : (
                            ` · Frist bis ${formatQuizDeadline(deadline)}`
                          ))}
                      </span>
                    </span>
                  </PersonRow>
                );
              })}
            </ul>
          )}
          <h2 className="mt-8 text-base font-semibold">Zertifikate</h2>
        </>
      )}

      {count > 0 && (
        <p className="mt-6 text-sm">
          <TextLink href={`${base}/pdf`} target="_blank">
            Alle {count} als ein PDF zum Drucken
          </TextLink>
        </p>
      )}
      {count > 0 && (
        <p className="mt-2 text-sm text-muted">
          {published === 0
            ? "Noch hat niemand eine öffentliche Seite zum Zertifikat aktiviert."
            : published === count
              ? `Alle ${count} haben ihre öffentliche Seite aktiviert.`
              : `${published} von ${count} ${published === 1 ? "hat" : "haben"} ihre öffentliche Seite aktiviert.`}
          {published > 0 && ` Aufrufe insgesamt: ${views}.`}
        </p>
      )}
      {count === 0 ? (
        <p className="mt-6 text-sm text-muted">
          {quiz
            ? "Noch hat niemand das Quiz bestanden."
            : "Noch wurde kein Zertifikat ausgestellt."}
        </p>
      ) : (
        <ul className="mt-4 divide-y divide-border border-y border-border">
          {issuance.certificates.map((certificate) => (
            <PersonRow
              key={certificate.id}
              name={certificate.recipientName}
              maxLength={MAX_RECIPIENT_NAME_LENGTH}
              renameAction={`${base}/${certificate.id}/name`}
              actions={
                <>
                  <TextLink href={`${base}/${certificate.id}/pdf`} target="_blank">
                    PDF
                  </TextLink>
                  <form method="post" action={`${base}/${certificate.id}/delete`}>
                    <ConfirmButton
                      question={`Zertifikat für ${certificate.recipientName} endgültig löschen?`}
                    >
                      Löschen
                    </ConfirmButton>
                  </form>
                </>
              }
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate">{certificate.recipientName}</span>
                <span className="block truncate text-sm text-muted">
                  {certificate.recipientEmail}
                </span>
                <span className="block text-sm text-muted">
                  <NotifyStatus
                    notifiedAt={certificate.notifiedAt}
                    failedAt={certificate.notifyFailedAt}
                    error={certificate.notifyError}
                    done="benachrichtigt"
                    pending="noch nicht benachrichtigt"
                  />
                  {signedInAt.has(certificate.recipientEmail)
                    ? ` · zuletzt angemeldet am ${formatDay(signedInAt.get(certificate.recipientEmail)!)}`
                    : certificate.notifiedAt && " · noch nie angemeldet"}
                  {certificate.publishedAt && (
                    <>
                      {" · "}
                      <a
                        href={`/z/${certificate.id}`}
                        target="_blank"
                        className="whitespace-nowrap font-medium text-emerald-700 underline underline-offset-2 hover:no-underline"
                      >
                        öffentliche Seite aktiv
                      </a>
                      {` · ${formatViews(certificate.viewCount)}`}
                    </>
                  )}
                  {certificate.quizTotal !== null &&
                    ` · Quiz bestanden mit ${certificate.quizCorrect} von ${certificate.quizTotal}`}
                </span>
              </span>
            </PersonRow>
          ))}
        </ul>
      )}

      <h2 className="mt-10 text-base font-semibold">Teilnehmende eintragen</h2>
      <p className="mt-1 text-sm text-muted">
        {quiz
          ? "Sie bekommen ihr Zertifikat, sobald sie das Quiz bestanden haben."
          : "Sie stehen danach oben in der Liste, bis du ihnen ein Zertifikat ausstellst."}
      </p>
      <IssueForm action={`${base}/add`} />

      <form method="post" action={`${base}/delete`} className="mt-10 border-t border-border pt-5">
        <ConfirmButton
          question={`Die ganze Kohorte „${issuance.courseTitle}“ mit ${count} Zertifikaten${
            candidates.length > 0 ? ` und ${candidates.length} Eingetragenen ohne Zertifikat` : ""
          } endgültig löschen?`}
        >
          Ganze Kohorte löschen
        </ConfirmButton>
      </form>
    </>
  );
}

const dayFormat = new Intl.DateTimeFormat("de-DE", {
  dateStyle: "long",
  timeZone: "Europe/Berlin",
});

function formatDay(date: Date): string {
  return dayFormat.format(date);
}

function formatViews(views: number): string {
  return views === 1 ? "1 Aufruf" : `${views} Aufrufe`;
}

/** Stand der Benachrichtigung: wann verschickt, oder wann und warum gescheitert. */
function NotifyStatus(props: {
  notifiedAt: Date | null;
  failedAt: Date | null;
  error: string | null;
  done: string;
  pending: string;
}) {
  if (props.notifiedAt) return `${props.done} am ${formatDay(props.notifiedAt)}`;
  if (props.failedAt) {
    return (
      <span className="text-red-700">
        Versand fehlgeschlagen am {formatDay(props.failedAt)}
        {props.error && ` (${props.error})`}
      </span>
    );
  }
  return props.pending;
}
