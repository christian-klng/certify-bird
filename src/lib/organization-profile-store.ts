import { db } from "./db";

export type OrganizationProfile = {
  website: string | null;
  about: string;
  /** Adresse des Logos samt Stand, damit Browser ein neues Logo sofort laden; null ohne Logo. */
  logoPath: string | null;
};

/** Das Profil für Anzeige und Badge; das Logo selbst wird nicht mitgeladen. */
export async function findProfile(organizationId: string): Promise<OrganizationProfile | null> {
  const [organization] = await db().$queryRaw<
    { website: string | null; about: string; hasLogo: boolean; updatedAt: Date }[]
  >`SELECT "website", "about", "logo" IS NOT NULL AS "hasLogo", "updatedAt"
    FROM "Organization" WHERE "id" = ${organizationId}`;
  if (!organization) return null;
  return {
    website: organization.website,
    about: organization.about,
    logoPath: organization.hasLogo ? `/anbieter/logo?v=${organization.updatedAt.getTime()}` : null,
  };
}

export async function findLogo(organizationId: string): Promise<Uint8Array<ArrayBuffer> | null> {
  const organization = await db().organization.findUnique({
    where: { id: organizationId },
    select: { logo: true },
  });
  return organization?.logo ? new Uint8Array(organization.logo) : null;
}

/** Speichert das Profil. Beim Logo heißt undefined: unverändert lassen, null: entfernen. */
export async function saveProfile(
  organizationId: string,
  profile: {
    name: string;
    website: string | null;
    about: string;
    logo: Uint8Array<ArrayBuffer> | null | undefined;
  },
): Promise<void> {
  await db().organization.update({
    where: { id: organizationId },
    data: {
      name: profile.name,
      website: profile.website,
      about: profile.about,
      ...(profile.logo !== undefined ? { logo: profile.logo } : {}),
    },
  });
}
