import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getRequestContext } from "@/lib/auth/request";
import { parseDescription, type DescriptionBlock } from "@/lib/certificates/description";
import { findPublishedCertificate } from "@/lib/certificates/public";
import { formatIssueDate } from "@/lib/certificates/recipients";
import { getCurrentTenant } from "@/lib/current-tenant";
import { CopyLinkButton } from "./copy-link";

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
  return {
    title,
    description,
    openGraph: { title, description, type: "article" },
    // Teilen ja, Auffinden über Suchmaschinen nein: Die Einwilligung gilt für
    // Personen, die die Adresse kennen.
    robots: "noindex",
  };
}

export default function PublicCertificatePage(props: PageProps<"/z/[id]">) {
  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-10">
      <Suspense fallback={null}>
        <PublicCertificate params={props.params} />
      </Suspense>
    </main>
  );
}

async function PublicCertificate(props: { params: PageProps<"/z/[id]">["params"] }) {
  // Der Proxy hat schon mit 404 geantwortet, wenn es nichts Öffentliches gibt.
  // Diese Prüfung bleibt, falls die Einwilligung dazwischen widerrufen wurde.
  const certificate = await load(props.params);
  if (!certificate) notFound();
  const { issuance } = certificate;
  const { origin } = await getRequestContext();
  const host = origin ? new URL(origin).host : null;
  const description = parseDescription(issuance.description);

  return (
    <article>
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
        <p className="font-medium">{issuance.issuerName}</p>
        <p className="inline-flex items-center gap-1.5 rounded-md bg-emerald-50 px-2.5 py-1 text-sm font-medium text-emerald-800">
          <CheckIcon />
          Echtes Zertifikat
        </p>
      </header>

      {/*
        Schmal: Kopf, Vorschau, Beschreibung untereinander.
        Breit: Kopf und Beschreibung links, Vorschau und Echtheit rechts. Die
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
            <Fact label="Ausgestellt am" value={formatIssueDate(issuance.issuedOn)} />
            <Fact label="Ausgestellt von" value={issuance.issuerName} />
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
              <p className="mt-1.5 text-muted">
                Diese Seite stellt {issuance.issuerName} selbst bereit
                {host && (
                  <>
                    {" "}
                    unter <span className="text-foreground">{host}</span>
                  </>
                )}
                . Sie bestätigt, dass das Zertifikat so ausgestellt wurde.
              </p>
              <p className="mt-3 text-xs text-muted">Zertifikats-ID</p>
              <p className="mt-0.5 break-all font-mono text-xs">{certificate.id}</p>
            </section>

            <CopyLinkButton />
          </div>
        </aside>

        {description.length > 0 && (
          <section className="lg:col-start-1 lg:row-start-2">
            <h2 className="text-lg font-semibold">Was das Zertifikat bescheinigt</h2>
            <Description blocks={description} />
          </section>
        )}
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
