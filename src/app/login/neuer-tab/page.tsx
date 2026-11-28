import { Suspense } from "react";
import { Heading, Page } from "@/components/ui";
import { getRequestContext } from "@/lib/auth/request";

export const metadata = { title: "Angemeldet – Certify Bird", robots: "noindex" };

/**
 * Ziel nach einer Anmeldung in einem abgeschirmten Fenster (Link aus einem
 * Webmailer geöffnet). Dort ist man zwar angemeldet, der Browser schickt die
 * Sitzung aber bei Formularen nicht mit. Weiter geht es im Tab, in dem der
 * Link angefordert wurde: Er wartet auf die Anmeldung (siehe WaitForLogin).
 * Ist er zu, hilft kein Link, weil auch ein daraus geöffneter Tab
 * abgeschirmt wäre: Die Adresse muss von Hand in einen neuen Tab.
 */
export default function NewTabPage(props: PageProps<"/login/neuer-tab">) {
  return (
    <Page>
      <Suspense fallback={null}>
        <NewTab searchParams={props.searchParams} />
      </Suspense>
    </Page>
  );
}

async function NewTab(props: { searchParams: PageProps<"/login/neuer-tab">["searchParams"] }) {
  const [{ origin }, params] = await Promise.all([getRequestContext(), props.searchParams]);
  const path = params.ziel === "verwaltung" ? "/admin" : "/meine-zertifikate";
  const address = origin ? `${origin.replace(/^https?:\/\//, "")}${path}` : path;

  return (
    <>
      <Heading
        title="Du bist angemeldet"
        text="Geh zurück zu dem Tab, in dem du den Anmeldelink angefordert hast. Dort geht es von selbst weiter. Dieses Fenster kannst du schließen."
      />
      <h2 className="mt-8 text-base font-semibold">Der Tab ist nicht mehr offen?</h2>
      <p className="mt-2 text-sm text-muted">
        Hier kannst du nicht weitermachen: Dieses Fenster wurde aus deinem Mail-Postfach heraus
        geöffnet und ist deshalb eingeschränkt, Formulare funktionieren darin nicht. Öffne einen
        neuen Tab und gib dort diese Adresse ein. Du bleibst angemeldet.
      </p>
      <p className="mt-4 select-all break-all rounded-md border border-border bg-background px-3 py-2 font-mono text-sm">
        {address}
      </p>
      <p className="mt-3 text-sm text-muted">
        Bitte kopieren oder abtippen, nicht aus diesem Fenster heraus öffnen.
      </p>
    </>
  );
}
