import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getRequestContext } from "@/lib/auth/request";
import { formatPeriod, formatScope } from "@/lib/certificates/course-details";
import { parseDescription, type DescriptionBlock } from "@/lib/certificates/description";
import { findPublishedCertificate } from "@/lib/certificates/public";
import { SHARE_IMAGE } from "@/lib/certificates/preview";
import { formatIssueDate } from "@/lib/certificates/recipients";
import { getCurrentTenant } from "@/lib/current-tenant";
import { displayWebsite } from "@/lib/organization-profile";
import { findProfile } from "@/lib/organization-profile-store";

async function load(params: PageProps<"/z/[id]">["params"]) {
  const tenant = await getCurrentTenant();
  if (tenant.kind !== "tenant") return null;
  return findPublishedCertificate(tenant.organization.id, (await params).id);
}

export async function generateMetadata(props: PageProps<"/z/[id]">): Promise<Metadata> {
  const certificate = await load(props.params);
  if (!certificate) return { title: "Zertifikat", robots: "noindex" };
  const title = `${certificate.recipientName} – ${certificate.issuance.courseTitle}`;
  const description = `Zertifikat von ${certificate.issuance.issuerName}, ausgestellt am ${formatIssueDate(certificate.issuance.issuedOn)}.`;
  // Vorschau-Dienste brauchen eine absolute Adresse für das Bild.
  const { origin } = await getRequestContext();
  const image = origin && {
    url: `${origin}/z/${certificate.id}/og`,
    ...SHARE_IMAGE,
    alt: `Zertifikat ${certificate.issuance.courseTitle} für ${certificate.recipientName}`,
  };
  return {
    title,
    description,
    openGraph: { title, description, type: "article", ...(image && { images: [image] }) },
    twitter: image
      ? { card: "summary_large_image", title, description, images: [image] }
      : { card: "summary", title, description },
    // Teilen ja, Auffinden über Suchmaschinen nein: Die Einwilligung gilt für
    // Personen, die die Adresse kennen.
    robots: "noindex",
  };
}

export default function PublicCertificatePage(props: PageProps<"/z/[id]">) {
  return (
    <>
      <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-10">
        <Suspense fallback={null}>
          <PublicCertificate params={props.params} />
        </Suspense>
      </main>
      <footer className="mx-auto w-full max-w-5xl px-6 pb-8">
        <p className="border-t border-border pt-6 text-sm text-muted">
          Bereitgestellt durch{" "}
          <a href="https://certifybird.com" rel="noopener" className="hover:text-foreground">
            Certify Bird
          </a>
        </p>
      </footer>
    </>
  );
}

async function PublicCertificate(props: { params: PageProps<"/z/[id]">["params"] }) {
  // Der Proxy hat schon mit 404 geantwortet, wenn es nichts Öffentliches gibt.
  // Diese Prüfung bleibt, falls die Einwilligung dazwischen widerrufen wurde.
  const certificate = await load(props.params);
  if (!certificate) notFound();
  const { issuance } = certificate;
  const [{ origin }, profile] = await Promise.all([
    getRequestContext(),
    findProfile(certificate.organizationId),
  ]);
  const host = origin ? new URL(origin).host : null;
  const description = parseDescription(issuance.description);
  const period = formatPeriod(issuance.startsOn, issuance.endsOn);
  const scope = formatScope(issuance);
  const facts = [
    { label: "Ausgestellt am", value: formatIssueDate(issuance.issuedOn) },
    period && { label: "Zeitraum", value: period },
    scope && { label: "Umfang", value: scope },
  ].filter((fact): fact is { label: string; value: string } => Boolean(fact));
  // Mit nur einer Angabe sähe die Kachelreihe leer aus; dann steht der Anbieter daneben.
  if (facts.length === 1) facts.push({ label: "Ausgestellt von", value: issuance.issuerName });

  return (
    <article>
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
        <div className="flex min-w-0 items-center gap-3">
          {profile?.logoPath && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={profile.logoPath}
              alt=""
              className="h-10 w-auto max-w-32 shrink-0 object-contain"
            />
          )}
          <p className="min-w-0">
            <span className="block font-medium">{issuance.issuerName}</span>
            {profile?.website && (
              <a
                href={profile.website}
                rel="noopener"
                className="block truncate text-sm text-muted hover:text-foreground hover:underline"
              >
                {displayWebsite(profile.website)}
              </a>
            )}
          </p>
        </div>
        <p className="inline-flex items-center gap-1.5 rounded-md bg-emerald-50 px-2.5 py-1 text-sm font-medium text-emerald-800">
          <CheckIcon />
          Digitales Zertifikat
        </p>
      </header>

      {/*
        Schmal: Kopf, Vorschau, Inhalt untereinander.
        Breit: Kopf und Inhalt links, Vorschau und Echtheit rechts. Die
        rechte Spalte überspannt beide Zeilen; die zweite Zeile ist flexibel,
        damit die Höhe der rechten Spalte den Kopf nicht auseinanderzieht.
      */}
      <div className="mt-8 grid gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,1fr)_20rem] lg:grid-rows-[auto_1fr]">
        <div>
          <p className="text-sm text-muted">Zertifikat für</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight sm:text-4xl">
            {certificate.recipientName}
          </h1>
          <p className="mt-3 text-xl font-medium">{issuance.courseTitle}</p>

          <dl className="mt-6 grid gap-3 sm:grid-cols-2">
            {facts.map((fact) => (
              <Fact key={fact.label} label={fact.label} value={fact.value} />
            ))}
          </dl>
        </div>

        <aside className="lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <div className="space-y-4 lg:sticky lg:top-8">
            {/* Bewusst nur ein kleines Bild und kein PDF: Die Seite ist öffentlich. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`/z/${certificate.id}/preview`}
              alt={`Verkleinerte Ansicht des Zertifikats ${issuance.courseTitle}`}
              className="block h-auto w-full max-w-sm rounded-md border border-border bg-white shadow-sm"
            />

            <section className="rounded-md border border-border px-4 py-3 text-sm">
              <h2 className="flex items-center gap-1.5 font-medium">
                <span className="text-emerald-700">
                  <CheckIcon />
                </span>
                Echtheit
              </h2>
              {host && (
                <>
                  <p className="mt-1.5 text-xs text-muted">Domain des Anbieters</p>
                  <p className="mt-0.5 break-all">{host}</p>
                </>
              )}
              <p className="mt-3 text-xs text-muted">Zertifikats-ID</p>
              <p className="mt-0.5 break-all font-mono text-xs">{certificate.id}</p>
            </section>

            {profile && (profile.about || profile.website) && (
              <section className="rounded-md border border-border px-4 py-3 text-sm">
                <h2 className="font-medium">Über {issuance.issuerName}</h2>
                {profile.about && (
                  <p className="mt-1.5 whitespace-pre-line text-muted">{profile.about}</p>
                )}
                {profile.website && (
                  <p className="mt-2">
                    <a
                      href={profile.website}
                      rel="noopener"
                      className="text-primary-strong underline underline-offset-2 hover:no-underline"
                    >
                      {displayWebsite(profile.website)}
                    </a>
                  </p>
                )}
              </section>
            )}
          </div>
        </aside>

        <div className="space-y-10 lg:col-start-1 lg:row-start-2">
          {description.length > 0 && (
            <section>
              <h2 className="text-lg font-semibold">Worum es geht</h2>
              <Description blocks={description} />
            </section>
          )}

          {issuance.format && (
            <section>
              <h2 className="text-lg font-semibold">Format</h2>
              <p className="mt-3 leading-relaxed">{issuance.format}</p>
            </section>
          )}

          {issuance.learningOutcomes.length > 0 && (
            <section>
              <h2 className="text-lg font-semibold">Lernziele</h2>
              <ul className="mt-3 space-y-2">
                {issuance.learningOutcomes.map((outcome) => (
                  <li key={outcome} className="flex gap-2.5 leading-relaxed">
                    <span className="mt-1 shrink-0 text-primary-strong">
                      <CheckIcon />
                    </span>
                    {outcome}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {issuance.topics.length > 0 && (
            <section>
              <h2 className="text-lg font-semibold">Themen</h2>
              <ul className="mt-3 flex flex-wrap gap-2">
                {issuance.topics.map((topic) => (
                  <li
                    key={topic}
                    className="rounded-md border border-border px-2.5 py-1 text-sm text-muted"
                  >
                    {topic}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {issuance.criteria && (
            <section>
              <h2 className="text-lg font-semibold">Leistungsnachweis</h2>
              <p className="mt-3 whitespace-pre-line leading-relaxed">{issuance.criteria}</p>
            </section>
          )}
        </div>
      </div>
    </article>
  );
}

function Fact(props: { label: string; value: string }) {
  return (
    <div className="rounded-md bg-primary/10 px-4 py-3">
      <dt className="text-xs text-muted">{props.label}</dt>
      <dd className="mt-0.5 font-medium">{props.value}</dd>
    </div>
  );
}

function Description(props: { blocks: DescriptionBlock[] }) {
  return (
    <div className="mt-3 space-y-3 leading-relaxed">
      {props.blocks.map((block, index) => {
        switch (block.kind) {
          case "heading":
            return (
              <h3
                key={index}
                className="pt-3 text-xs font-semibold tracking-wider text-muted"
              >
                {block.text}
              </h3>
            );
          case "paragraph":
            return (
              <p key={index} className="whitespace-pre-line">
                {block.text}
              </p>
            );
          case "list": {
            const List = block.ordered ? "ol" : "ul";
            return (
              <List
                key={index}
                className={`space-y-1.5 pl-5 ${block.ordered ? "list-decimal" : "list-disc"}`}
              >
                {block.items.map((item, itemIndex) => (
                  <li key={itemIndex} className="pl-1">
                    {item}
                  </li>
                ))}
              </List>
            );
          }
        }
      })}
    </div>
  );
}

function CheckIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" className="h-4 w-4">
      <path
        fillRule="evenodd"
        d="M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm3.86-9.86a.75.75 0 0 0-1.22-.88l-3.24 4.5-1.6-1.6a.75.75 0 1 0-1.06 1.06l2.22 2.22a.75.75 0 0 0 1.14-.09l3.76-5.2Z"
        clipRule="evenodd"
      />
    </svg>
  );
}
