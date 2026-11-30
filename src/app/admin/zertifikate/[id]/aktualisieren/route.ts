import { seeOther } from "@/lib/auth/request";
import { refreshIssuance } from "@/lib/certificates/issuances";
import { requireMember } from "@/lib/certificates/request";

/**
 * Übernimmt aktuellen Anbieternamen und aktuelle Vorlage für eine Kohorte,
 * auch mit ausgestellten Zertifikaten. IDs und Freigaben bleiben.
 */
export async function POST(
  request: Request,
  context: RouteContext<"/admin/zertifikate/[id]/aktualisieren">,
) {
  const member = await requireMember(request);
  if (member instanceof Response) return member;
  const { id } = await context.params;

  const result = await refreshIssuance(member.organization.id, id);
  if (!result.ok) return seeOther("/admin/zertifikate");
  return seeOther(`/admin/zertifikate/${id}?${result.withTemplate ? "refreshed" : "refreshedName"}`);
}
