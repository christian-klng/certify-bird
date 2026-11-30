import { Prisma } from "@/generated/prisma/client";
import { db } from "../db";
import { pickCourseDetails } from "./course-details";
import type { Design, PlaceholderValues } from "./design";
import type { QuizContent } from "../quizzes/quiz";
import { quizContent } from "../quizzes/store";
import { formatIssueDate, type Recipient } from "./recipients";

export const MAX_COURSE_TITLE_LENGTH = 200;

// Alle Zugriffe sind auf den Mandanten beschränkt: Eine fremde ID findet nichts.

export function listIssuances(organizationId: string) {
  return db().issuance.findMany({
    where: { organizationId },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      courseTitle: true,
      issuedOn: true,
      quiz: true,
      template: { select: { name: true } },
      _count: { select: { certificates: true, candidates: true } },
    },
  });
}

export function findIssuance(organizationId: string, id: string) {
  return db().issuance.findFirst({
    where: { id, organizationId },
    include: {
      certificates: { orderBy: { recipientName: "asc" } },
      candidates: { orderBy: { name: "asc" } },
      quizRef: { select: { id: true, name: true } },
      template: { select: { id: true, name: true } },
    },
  });
}

export type CreateResult =
  | { ok: true; id: string }
  | { ok: false; reason: "no-template" | "no-quiz" | "empty-quiz" };

/**
 * Legt eine Kohorte an: einen Durchgang eines Kurses mit fester Vorlage und,
 * wenn gewünscht, einem Quiz. Die Personen werden nur eingetragen; ein
 * Zertifikat bekommen sie später (siehe issueCertificates) oder, mit Quiz,
 * sobald sie es bestanden haben.
 */
export async function createIssuance(
  organization: { id: string; name: string },
  input: {
    templateId: string;
    quizId: string | null;
    courseTitle: string;
    issuedOn: Date;
    startsOn: Date | null;
    endsOn: Date | null;
    recipients: Recipient[];
  },
): Promise<CreateResult> {
  const template = await db().certificateTemplate.findFirst({
    where: { id: input.templateId, organizationId: organization.id },
  });
  if (!template) return { ok: false, reason: "no-template" };

  let quiz: { id: string; content: QuizContent } | null = null;
  if (input.quizId) {
    const found = await db().quiz.findFirst({
      where: { id: input.quizId, organizationId: organization.id },
    });
    if (!found) return { ok: false, reason: "no-quiz" };
    quiz = { id: found.id, content: quizContent(found) };
    if (quiz.content.questions.length === 0) return { ok: false, reason: "empty-quiz" };
  }

  const issuance = await db().issuance.create({
    data: {
      organizationId: organization.id,
      templateId: template.id,
      courseTitle: input.courseTitle,
      issuerName: organization.name,
      issuedOn: input.issuedOn,
      startsOn: input.startsOn,
      endsOn: input.endsOn,
      // Vorläufige Kopie; maßgeblich ist der Stand beim ersten Zertifikat (freezeTemplate).
      description: template.description,
      ...pickCourseDetails(template),
      design: template.design as object,
      ...(quiz ? { quizId: quiz.id, quiz: quiz.content as object } : {}),
      candidates: {
        create: input.recipients.map((recipient) => ({
          organizationId: organization.id,
          name: recipient.name,
          email: recipient.email,
        })),
      },
    },
    select: { id: true },
  });
  return { ok: true, id: issuance.id };
}

export type AddResult =
  | { ok: true }
  | { ok: false; reason: "not-found" }
  | { ok: false; reason: "duplicates"; emails: string[] };

/**
 * Trägt weitere Personen in eine Kohorte ein; wer schon dabei ist, wird
 * gemeldet. Ein Zertifikat entsteht dabei noch nicht.
 */
export async function addRecipients(
  organizationId: string,
  issuanceId: string,
  recipients: Recipient[],
): Promise<AddResult> {
  const issuance = await db().issuance.findFirst({
    where: { id: issuanceId, organizationId },
    select: { id: true },
  });
  if (!issuance) return { ok: false, reason: "not-found" };

  const emails = recipients.map((r) => r.email);
  const [certificates, candidates] = await Promise.all([
    db().certificate.findMany({
      where: { issuanceId, recipientEmail: { in: emails } },
      select: { recipientEmail: true },
    }),
    db().quizCandidate.findMany({
      where: { issuanceId, email: { in: emails } },
      select: { email: true },
    }),
  ]);
  const existing = [...certificates.map((c) => c.recipientEmail), ...candidates.map((c) => c.email)];
  if (existing.length > 0) return { ok: false, reason: "duplicates", emails: existing };

  await db().quizCandidate.createMany({
    data: recipients.map((recipient) => ({
      organizationId,
      issuanceId,
      name: recipient.name,
      email: recipient.email,
    })),
  });
  return { ok: true };
}

export type QuizChangeResult =
  | { ok: true }
  | { ok: false; reason: "not-found" | "no-quiz" | "empty-quiz" };

/**
 * Setzt, wechselt oder entfernt das Quiz einer Kohorte (quizId null: ohne
 * Quiz). Die Kohorte bekommt eine frische Kopie, auch wenn es dasselbe Quiz
 * ist; so lässt sich eine überarbeitete Fassung übernehmen. Ausgestellte
 * Zertifikate bleiben, wie sie sind. Für die Eingetragenen gilt:
 *
 * - Mit neuem Quiz zählen bisherige Versuche nicht mehr. Wer schon eingeladen
 *   war, behält Einladung und Frist.
 * - Ohne Quiz warten sie darauf, dass die Verwaltung ausstellt. Einladung,
 *   Frist und Versuche verfallen, damit ein späteres Quiz neu einlädt.
 */
export async function setIssuanceQuiz(
  organizationId: string,
  issuanceId: string,
  quizId: string | null,
): Promise<QuizChangeResult> {
  let quiz: { id: string; content: QuizContent } | null = null;
  if (quizId) {
    const found = await db().quiz.findFirst({ where: { id: quizId, organizationId } });
    if (!found) return { ok: false, reason: "no-quiz" };
    quiz = { id: found.id, content: quizContent(found) };
    if (quiz.content.questions.length === 0) return { ok: false, reason: "empty-quiz" };
  }

  return db().$transaction(async (tx) => {
    const updated = await tx.issuance.updateMany({
      where: { id: issuanceId, organizationId },
      data: quiz
        ? { quizId: quiz.id, quiz: quiz.content as object }
        : { quizId: null, quiz: Prisma.DbNull },
    });
    if (updated.count !== 1) return { ok: false, reason: "not-found" };

    const fresh = { attempts: 0, lastCorrect: null, lastTotal: null };
    await tx.quizCandidate.updateMany({
      where: { issuanceId, organizationId },
      data: quiz ? fresh : { ...fresh, notifiedAt: null, quizDeadline: null },
    });
    return { ok: true };
  });
}

type Transaction = Parameters<Parameters<ReturnType<typeof db>["$transaction"]>[0]>[0];

/**
 * Hält fest, wie die Vorlage aussieht und wie der Anbieter heißt, sobald das
 * erste Zertifikat einer Kohorte entsteht. Bis dahin wirken Änderungen an der Vorlage noch; danach
 * bleiben alle Zertifikate der Kohorte gleich, auch wenn die Vorlage geändert
 * oder gelöscht wird. Gibt es die Vorlage nicht mehr, bleibt die Kopie vom
 * Anlegen der Kohorte.
 */
export async function freezeTemplate(
  tx: Transaction,
  organizationId: string,
  issuanceId: string,
  issuedOn?: Date,
): Promise<void> {
  const existing = await tx.certificate.count({ where: { issuanceId } });
  if (existing > 0) return;
  await applyTemplate(tx, organizationId, issuanceId, issuedOn);
}

/**
 * Kopiert den aktuellen Namen des Anbieters und, falls es die Vorlage noch
 * gibt, ihre Angaben in die Kohorte. Liefert null, wenn es die Kohorte nicht
 * gibt, sonst ob eine Vorlage übernommen wurde.
 */
async function applyTemplate(
  tx: Transaction,
  organizationId: string,
  issuanceId: string,
  issuedOn?: Date,
): Promise<{ withTemplate: boolean } | null> {
  const issuance = await tx.issuance.findFirst({
    where: { id: issuanceId, organizationId },
    select: {
      organization: { select: { name: true } },
      template: {
        select: {
          description: true,
          design: true,
          learningOutcomes: true,
          topics: true,
          criteria: true,
          format: true,
          workload: true,
          ects: true,
        },
      },
    },
  });
  if (!issuance) return null;
  await tx.issuance.update({
    where: { id: issuanceId },
    data: {
      issuerName: issuance.organization.name,
      ...(issuance.template
        ? {
            description: issuance.template.description,
            ...pickCourseDetails(issuance.template),
            design: issuance.template.design as object,
          }
        : {}),
      ...(issuedOn ? { issuedOn } : {}),
    },
  });
  return { withTemplate: issuance.template !== null };
}

export type IssueResult =
  | { ok: true; issued: number }
  | { ok: false; reason: "not-found" | "quiz" | "nobody" };

/**
 * Stellt eingetragenen Personen einer Kohorte ihr Zertifikat aus. Das Datum
 * gilt für die ganze Kohorte und lässt sich nur setzen, solange sie noch kein
 * Zertifikat enthält. Kohorten mit Quiz stellen von selbst aus, sobald jemand
 * besteht; hier ist das nicht möglich.
 */
export async function issueCertificates(
  organizationId: string,
  issuanceId: string,
  input: { candidateIds: string[]; issuedOn: Date | null },
): Promise<IssueResult> {
  return db().$transaction(async (tx) => {
    const issuance = await tx.issuance.findFirst({
      where: { id: issuanceId, organizationId },
      select: { id: true, quiz: true },
    });
    if (!issuance) return { ok: false, reason: "not-found" };
    if (issuance.quiz !== null) return { ok: false, reason: "quiz" };

    const candidates = await tx.quizCandidate.findMany({
      where: { issuanceId, organizationId, id: { in: input.candidateIds } },
    });
    if (candidates.length === 0) return { ok: false, reason: "nobody" };

    await freezeTemplate(tx, organizationId, issuanceId, input.issuedOn ?? undefined);
    await tx.certificate.createMany({
      data: candidates.map((candidate) => ({
        organizationId,
        issuanceId,
        recipientName: candidate.name,
        recipientEmail: candidate.email,
      })),
    });
    await tx.quizCandidate.deleteMany({
      where: { issuanceId, id: { in: candidates.map((c) => c.id) } },
    });
    return { ok: true, issued: candidates.length };
  });
}

export type PeriodResult = { ok: true } | { ok: false; reason: "not-found" | "issued" };

/**
 * Ändert den Zeitraum einer Kohorte. Wie das Ausstellungsdatum steht er fest,
 * sobald es ein Zertifikat gibt: Ausgestellte Zertifikate ändern sich nicht.
 */
export async function setIssuancePeriod(
  organizationId: string,
  issuanceId: string,
  period: { startsOn: Date | null; endsOn: Date | null },
): Promise<PeriodResult> {
  return db().$transaction(async (tx) => {
    const issuance = await tx.issuance.findFirst({
      where: { id: issuanceId, organizationId },
      select: { _count: { select: { certificates: true } } },
    });
    if (!issuance) return { ok: false, reason: "not-found" };
    if (issuance._count.certificates > 0) return { ok: false, reason: "issued" };
    await tx.issuance.update({ where: { id: issuanceId }, data: period });
    return { ok: true };
  });
}

export type RefreshResult =
  | { ok: true; withTemplate: boolean }
  | { ok: false; reason: "not-found" };

/**
 * Übernimmt für eine Kohorte noch einmal den aktuellen Namen des Anbieters und
 * die aktuelle Vorlage (Gestaltung, Beschreibung, Angaben zur Weiterbildung),
 * auch wenn schon Zertifikate ausgestellt sind. Gedacht für Korrekturen. Die
 * Zertifikate behalten ID, Empfänger und Freigabe; da sie bei jedem Abruf aus
 * diesen Daten entstehen, zeigen sie danach den neuen Stand. Gibt es die
 * Vorlage nicht mehr, ändert sich nur der Name des Anbieters.
 */
export async function refreshIssuance(
  organizationId: string,
  issuanceId: string,
): Promise<RefreshResult> {
  return db().$transaction(async (tx) => {
    // Wie freezeTemplate, nur auch dann, wenn es schon Zertifikate gibt.
    const applied = await applyTemplate(tx, organizationId, issuanceId);
    return applied ? { ok: true, ...applied } : { ok: false, reason: "not-found" };
  });
}

/** Einen Namen korrigieren. Liefert false, wenn es das Zertifikat nicht gibt. */
export async function renameCertificate(
  organizationId: string,
  issuanceId: string,
  id: string,
  name: string,
): Promise<boolean> {
  const result = await db().certificate.updateMany({
    where: { id, issuanceId, organizationId },
    data: { recipientName: name },
  });
  return result.count === 1;
}

/** Den Namen einer eingetragenen Person ohne Zertifikat korrigieren. */
export async function renameCandidate(
  organizationId: string,
  issuanceId: string,
  id: string,
  name: string,
): Promise<boolean> {
  const result = await db().quizCandidate.updateMany({
    where: { id, issuanceId, organizationId },
    data: { name },
  });
  return result.count === 1;
}

export async function deleteIssuance(organizationId: string, id: string): Promise<void> {
  await db().issuance.deleteMany({ where: { id, organizationId } });
}

export async function deleteCertificate(
  organizationId: string,
  issuanceId: string,
  id: string,
): Promise<void> {
  await db().certificate.deleteMany({ where: { id, issuanceId, organizationId } });
}

/** Die Werte, die auf dem Zertifikat einer Person stehen. */
export function certificateValues(
  issuance: { courseTitle: string; issuerName: string; issuedOn: Date },
  recipientName: string,
): PlaceholderValues {
  return {
    name: recipientName,
    kurs: issuance.courseTitle,
    datum: formatIssueDate(issuance.issuedOn),
    anbieter: issuance.issuerName,
  };
}

/** Die gespeicherte Gestaltung einer Kohorte. Sie wurde beim Speichern der Vorlage geprüft. */
export function issuanceDesign(issuance: { design: unknown }): Design {
  return issuance.design as Design;
}
