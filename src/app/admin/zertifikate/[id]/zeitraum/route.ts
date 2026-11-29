import { seeOther } from "@/lib/auth/request";
import { readPeriod } from "@/lib/certificates/course-details";
import { setIssuancePeriod } from "@/lib/certificates/issuances";
import { requireMember } from "@/lib/certificates/request";

/** Ändert den Zeitraum einer Kohorte, solange sie noch kein Zertifikat hat. */
export async function POST(
  request: Request,
  context: RouteContext<"/admin/zertifikate/[id]/zeitraum">,
) {
  const member = await requireMember(request);
  if (member instanceof Response) return member;
  const { id } = await context.params;
  const base = `/admin/zertifikate/${id}`;

  const form = await request.formData();
  const period = readPeriod(form.get("startsOn"), form.get("endsOn"));
  if (!period.ok) return seeOther(`${base}?error=period`);

  const result = await setIssuancePeriod(member.organization.id, id, period);
  if (result.ok) return seeOther(`${base}?periodSet`);
  if (result.reason === "not-found") return seeOther("/admin/zertifikate");
  return seeOther(`${base}?error=period-issued`);
}
