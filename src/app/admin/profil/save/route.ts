import { seeOther } from "@/lib/auth/request";
import { requireMember } from "@/lib/certificates/request";
import {
  MAX_LOGO_UPLOAD_BYTES,
  normalizeAbout,
  normalizeLinkedInOrganizationId,
  normalizeOrganizationName,
  normalizeWebsite,
  processLogo,
} from "@/lib/organization-profile";
import { saveProfile } from "@/lib/organization-profile-store";

/** Speichert das Profil des Anbieters. Nur Inhaber dürfen das. */
export async function POST(request: Request) {
  const member = await requireMember(request);
  if (member instanceof Response) return member;
  if (member.role !== "OWNER") return new Response(null, { status: 403 });

  // Etwas Luft für die übrigen Felder neben dem Logo.
  const limit = MAX_LOGO_UPLOAD_BYTES + 64 * 1024;
  if (Number(request.headers.get("content-length") ?? 0) > limit) {
    return seeOther("/admin/profil?error=logo");
  }
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return seeOther("/admin/profil?error=logo");
  }

  const name = normalizeOrganizationName(form.get("name"));
  if (!name) return seeOther("/admin/profil?error=name");
  const website = normalizeWebsite(form.get("website"));
  if (website === undefined) return seeOther("/admin/profil?error=website");
  const about = normalizeAbout(form.get("about"));
  if (about === null) return seeOther("/admin/profil?error=about");
  const linkedinOrganizationId = normalizeLinkedInOrganizationId(form.get("linkedinOrganizationId"));
  if (linkedinOrganizationId === undefined) return seeOther("/admin/profil?error=linkedin");

  let logo: Uint8Array<ArrayBuffer> | null | undefined;
  const file = form.get("logo");
  if (file instanceof File && file.size > 0) {
    if (file.size > MAX_LOGO_UPLOAD_BYTES) return seeOther("/admin/profil?error=logo");
    logo = await processLogo(new Uint8Array(await file.arrayBuffer()));
    if (!logo) return seeOther("/admin/profil?error=logo");
  } else if (form.get("removeLogo")) {
    logo = null;
  }

  await saveProfile(member.organization.id, { name, website, about, linkedinOrganizationId, logo });
  return seeOther("/admin/profil?saved");
}
