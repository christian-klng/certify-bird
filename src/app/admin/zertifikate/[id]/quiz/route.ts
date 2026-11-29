import { seeOther } from "@/lib/auth/request";
import { setIssuanceQuiz } from "@/lib/certificates/issuances";
import { requireMember } from "@/lib/certificates/request";

/** Setzt, wechselt oder entfernt das Quiz einer Kohorte. Leere Auswahl: ohne Quiz. */
export async function POST(request: Request, context: RouteContext<"/admin/zertifikate/[id]/quiz">) {
  const member = await requireMember(request);
  if (member instanceof Response) return member;
  const { id } = await context.params;
  const base = `/admin/zertifikate/${id}`;

  const raw = (await request.formData()).get("quizId");
  const quizId = typeof raw === "string" && raw ? raw : null;

  const result = await setIssuanceQuiz(member.organization.id, id, quizId);
  if (result.ok) return seeOther(`${base}?${quizId ? "quizSet" : "quizRemoved"}`);
  if (result.reason === "not-found") return seeOther("/admin/zertifikate");
  return seeOther(`${base}?error=${result.reason}`);
}
