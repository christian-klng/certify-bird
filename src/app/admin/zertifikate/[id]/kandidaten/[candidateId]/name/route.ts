import { seeOther } from "@/lib/auth/request";
import { renameCandidate } from "@/lib/certificates/issuances";
import { normalizeRecipientName } from "@/lib/certificates/recipients";
import { requireMember } from "@/lib/certificates/request";

/** Korrigiert den Namen einer eingetragenen Person, die noch kein Zertifikat hat. */
export async function POST(
  request: Request,
  context: RouteContext<"/admin/zertifikate/[id]/kandidaten/[candidateId]/name">,
) {
  const member = await requireMember(request);
  if (member instanceof Response) return member;
  const { id, candidateId } = await context.params;
  const base = `/admin/zertifikate/${id}`;

  const name = normalizeRecipientName((await request.formData()).get("name"));
  if (!name) return seeOther(`${base}?error=name`);
  const renamed = await renameCandidate(member.organization.id, id, candidateId, name);
  return seeOther(renamed ? `${base}?renamed` : base);
}
