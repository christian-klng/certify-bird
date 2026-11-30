import { seeOther } from "@/lib/auth/request";
import { renameCertificate } from "@/lib/certificates/issuances";
import { normalizeRecipientName } from "@/lib/certificates/recipients";
import { requireMember } from "@/lib/certificates/request";

/**
 * Korrigiert den Namen auf einem Zertifikat. ID, E-Mail-Adresse und Freigabe
 * bleiben; PDF, öffentliche Seite und Open Badge zeigen sofort den neuen Namen.
 */
export async function POST(
  request: Request,
  context: RouteContext<"/admin/zertifikate/[id]/[certId]/name">,
) {
  const member = await requireMember(request);
  if (member instanceof Response) return member;
  const { id, certId } = await context.params;
  const base = `/admin/zertifikate/${id}`;

  const name = normalizeRecipientName((await request.formData()).get("name"));
  if (!name) return seeOther(`${base}?error=name`);
  const renamed = await renameCertificate(member.organization.id, id, certId, name);
  return seeOther(renamed ? `${base}?renamed` : base);
}
