import { getCurrentTenant } from "@/lib/current-tenant";
import { findLogo } from "@/lib/organization-profile-store";

/**
 * Das Logo des Anbieters, öffentlich wie die Zertifikatsseiten. Die Adresse
 * trägt den Stand (?v=), deshalb darf es lange zwischengespeichert werden.
 */
export async function GET() {
  const tenant = await getCurrentTenant();
  if (tenant.kind !== "tenant") return new Response(null, { status: 404 });
  const logo = await findLogo(tenant.organization.id);
  if (!logo) return new Response(null, { status: 404 });
  return new Response(logo, {
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
