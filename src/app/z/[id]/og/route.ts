import { renderShareImageJpeg } from "@/lib/certificates/preview";
import { publicCertificateImage } from "@/lib/certificates/public-image";
import { getCurrentTenant } from "@/lib/current-tenant";

/** Bild eines veröffentlichten Zertifikats für Link-Vorschauen beim Teilen (og:image). */
export async function GET(_request: Request, context: RouteContext<"/z/[id]/og">) {
  const tenant = await getCurrentTenant();
  if (tenant.kind !== "tenant") return new Response(null, { status: 404 });
  const { id } = await context.params;
  return publicCertificateImage(tenant.organization.id, id, "og", renderShareImageJpeg);
}
