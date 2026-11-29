import { getRequestContext } from "@/lib/auth/request";
import { issuerProfile } from "@/lib/badges/credential";
import { findProfile } from "@/lib/organization-profile-store";

/** Das Aussteller-Profil des Mandanten, auf das seine Open Badges verweisen. */
export async function GET() {
  const { tenant, origin } = await getRequestContext();
  if (tenant.kind !== "tenant" || !origin) return new Response(null, { status: 404 });
  const profile = await findProfile(tenant.organization.id);
  const details = profile && {
    website: profile.website,
    about: profile.about,
    imageUrl: profile.logoPath ? `${origin}${profile.logoPath}` : null,
  };
  return Response.json(issuerProfile(origin, tenant.organization.name, details ?? undefined), {
    headers: { "Access-Control-Allow-Origin": "*", "Cache-Control": "public, max-age=300" },
  });
}
