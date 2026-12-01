import { PUBLIC_PREVIEW, renderPreviewJpeg } from "@/lib/certificates/preview";
import { publicCertificateImage } from "@/lib/certificates/public-image";
import { getCurrentTenant } from "@/lib/current-tenant";

/** Ein kleines Vorschaubild eines veröffentlichten Zertifikats für die öffentliche Seite. */
export async function GET(_request: Request, context: RouteContext<"/z/[id]/preview">) {
  const tenant = await getCurrentTenant();
  if (tenant.kind !== "tenant") return new Response(null, { status: 404 });
  const { id } = await context.params;
  return publicCertificateImage(tenant.organization.id, id, "preview", (pdf) =>
    renderPreviewJpeg(pdf, PUBLIC_PREVIEW),
  );
}
