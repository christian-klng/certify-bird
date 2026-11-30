import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { Heading, Notice, Page, TextLink } from "@/components/ui";
import { getCurrentMember } from "@/lib/auth/request";
import {
  MAX_ABOUT_LENGTH,
  MAX_LINKEDIN_LENGTH,
  MAX_NAME_LENGTH,
  MAX_WEBSITE_LENGTH,
  MIN_NAME_LENGTH,
} from "@/lib/organization-profile";
import { findProfile } from "@/lib/organization-profile-store";

export const metadata = { title: "Profil des Anbieters – Certify Bird", robots: "noindex" };

export default function ProfilePage(props: PageProps<"/admin/profil">) {
  return (
    <Page>
      <Suspense fallback={null}>
        <Profile searchParams={props.searchParams} />
      </Suspense>
    </Page>
  );
}

const input =
  "mt-1.5 block w-full rounded-md border border-border bg-background px-3 py-2 text-base outline-none focus:border-primary focus:ring-2 focus:ring-primary/30";

async function Profile(props: { searchParams: PageProps<"/admin/profil">["searchParams"] }) {
  const member = await getCurrentMember();
  if (!member) redirect("/login");
  if (member.role !== "OWNER") notFound();
  const query = await props.searchParams;
  const profile = await findProfile(member.organization.id);
  if (!profile) notFound();

  return (
    <>
      <p className="text-sm">
        <TextLink href="/admin">← Verwaltung</TextLink>
      </p>
      <Heading
        title="Profil des Anbieters"
        text={`So stellt sich ${member.organization.name} auf den öffentlichen Zertifikatsseiten und im Open Badge vor. Außer dem Namen sind alle Angaben freiwillig.`}
      />
      {"saved" in query && <Notice>Das Profil ist gespeichert.</Notice>}
      {query.error === "name" && (
        <Notice tone="error">
          Bitte gib einen Namen mit {MIN_NAME_LENGTH} bis {MAX_NAME_LENGTH} Zeichen ein.
        </Notice>
      )}
      {query.error === "website" && (
        <Notice tone="error">Bitte gib eine gültige Website-Adresse an, zum Beispiel akademie.de.</Notice>
      )}
      {query.error === "about" && (
        <Notice tone="error">Das Kurzprofil ist zu lang (höchstens {MAX_ABOUT_LENGTH} Zeichen).</Notice>
      )}
      {query.error === "linkedin" && (
        <Notice tone="error">
          Darin steckt keine Nummer einer LinkedIn-Unternehmensseite. Bitte gib die Nummer an
          oder die Adresse, die beim Öffnen der Seite als Admin in der Adressleiste steht.
        </Notice>
      )}
      {query.error === "logo" && (
        <Notice tone="error">
          Das Logo ließ sich nicht lesen. Bitte nimm eine PNG-, JPEG- oder WebP-Datei bis 2 MB.
        </Notice>
      )}

      <form method="post" action="/admin/profil/save" encType="multipart/form-data">
        <label className="mt-5 block">
          <span className="text-sm font-medium">Name</span>
          <input
            name="name"
            className={input}
            defaultValue={member.organization.name}
            required
            minLength={MIN_NAME_LENGTH}
            maxLength={MAX_NAME_LENGTH}
          />
          <span className="mt-1.5 block text-sm text-muted">
            Kohorten übernehmen ihn mit dem ersten Zertifikat. Kohorten mit ausgestellten
            Zertifikaten behalten ihren Namen, bis du dort „Aktuelle Angaben übernehmen“ wählst.
          </span>
        </label>
        <label className="mt-5 block">
          <span className="text-sm font-medium">Website</span>
          <input
            name="website"
            className={input}
            defaultValue={profile.website ?? ""}
            maxLength={MAX_WEBSITE_LENGTH}
            placeholder="akademie.de"
          />
        </label>
        <label className="mt-5 block">
          <span className="text-sm font-medium">Kurzprofil</span>
          <textarea
            name="about"
            className={`${input} h-32`}
            defaultValue={profile.about}
            maxLength={MAX_ABOUT_LENGTH}
            placeholder="Wer ihr seid und wofür eure Weiterbildungen stehen, in zwei, drei Sätzen."
          />
        </label>
        <label className="mt-5 block">
          <span className="text-sm font-medium">LinkedIn-Unternehmensseite</span>
          <input
            name="linkedinOrganizationId"
            className={input}
            defaultValue={profile.linkedinOrganizationId ?? ""}
            maxLength={MAX_LINKEDIN_LENGTH}
            placeholder="12345678"
          />
          <span className="mt-1.5 block text-sm text-muted">
            Die Nummer eurer Seite. Teilnehmende können ihr Zertifikat mit einem Klick in ihr
            LinkedIn-Profil übernehmen; mit der Nummer erscheint es dort mit eurem Logo und
            verlinkt auf eure Seite, ohne sie nur mit eurem Namen. Die Nummer steht in der
            Adressleiste, wenn ihr die Seite als Admin öffnet:
            linkedin.com/company/<strong>12345678</strong>/admin. Ihr könnt auch diese ganze
            Adresse einfügen.
          </span>
        </label>
        <div className="mt-5">
          <span className="text-sm font-medium">Logo</span>
          {profile.logoPath && (
            <div className="mt-1.5 flex items-center gap-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={profile.logoPath}
                alt="Aktuelles Logo"
                className="h-12 w-auto max-w-40 rounded border border-border bg-white object-contain p-1"
              />
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="removeLogo" />
                Logo entfernen
              </label>
            </div>
          )}
          <input
            type="file"
            name="logo"
            accept="image/png,image/jpeg,image/webp"
            className="mt-2 block w-full text-sm text-muted file:mr-3 file:cursor-pointer file:rounded-md file:border file:border-solid file:border-border file:bg-background file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-foreground hover:file:bg-primary/10"
          />
          <span className="mt-1.5 block text-sm text-muted">
            PNG, JPEG oder WebP bis 2 MB, am besten quadratisch oder quer mit transparentem
            Hintergrund. Es wird auf höchstens 400 Pixel verkleinert.
          </span>
        </div>
        <button
          type="submit"
          className="mt-6 inline-flex items-center justify-center rounded-md bg-primary-strong px-4 py-2 text-base font-medium text-white hover:brightness-95"
        >
          Speichern
        </button>
      </form>
    </>
  );
}
