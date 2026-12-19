import { useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Loader2 } from "lucide-react";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { AnswerHero } from "@/components/AnswerHero";
import { StatuteBlock } from "@/components/StatuteBlock";
import { RequestForm } from "@/components/RequestForm";
import { LegalDisclaimer } from "@/components/LegalDisclaimer";
import { Button } from "@/components/ui/button";
import { STATES } from "@/data/states";
import { getRegulation } from "@/lib/regulations.functions";
import { getMunicipalityBySlug } from "@/lib/municipalities.functions";
import { loadTown } from "@/lib/town-loader";
import { titleFromSlug } from "@/lib/municipality-url";
import { evaluate, townRules } from "@/lib/answer";
import { GENERIC_ERROR_MESSAGE } from "@/lib/public-error";
import { canonicalHead } from "@/lib/seo";

export const Route = createFileRoute("/$state/$municipality")({
  // The town lookup runs on the server so unknown towns get a real 404; the
  // answer itself still renders in the browser, against the visitor's clock.
  ssr: "data-only",
  loader: ({ params }) => loadTown(params, getMunicipalityBySlug),
  head: ({ params }) => {
    const stateName =
      STATES.find((s) => s.code === params.state.toUpperCase())?.name ?? params.state.toUpperCase();
    const town = titleFromSlug(params.municipality);
    const title = `Are Fireworks Legal Today in ${town}, ${stateName}?`;
    const description = `Today's fireworks rules for ${town}, ${stateName} — whether they're allowed, the permitted hours, and the statute behind it.`;
    const path = `/${params.state}/${params.municipality}`;
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "article" },
        { name: "twitter:card", content: "summary_large_image" },
        ...canonicalHead(path).meta,
      ],
      links: canonicalHead(path).links,
    };
  },
  component: TownAnswer,
});

function TownAnswer() {
  const { state } = Route.useParams();
  const town = Route.useLoaderData();
  const stateCode = state.toUpperCase();
  const stateName = STATES.find((s) => s.code === stateCode)?.name ?? stateCode;

  const fetchRegulation = useServerFn(getRegulation);

  const [showReportForm, setShowReportForm] = useState(false);
  const requestRef = useRef<HTMLDivElement>(null);
  const reportRef = useRef<HTMLDivElement>(null);

  const regulationQuery = useQuery({
    queryKey: ["regulation", town.id],
    queryFn: () =>
      fetchRegulation({
        data: { municipalityId: town.id, stateCode, stateName },
      }),
    staleTime: 5 * 60_000,
  });

  const rules = regulationQuery.data ? townRules(regulationQuery.data) : null;

  const scrollTo = (ref: React.RefObject<HTMLDivElement | null>) =>
    ref.current?.scrollIntoView({ behavior: "smooth", block: "start" });

  const revealReportForm = () => {
    setShowReportForm(true);
    requestAnimationFrame(() => scrollTo(reportRef));
  };

  return (
    <div className="min-h-screen relative flex flex-col">
      <div className="absolute inset-x-0 top-0 h-[520px] sparkler-bloom opacity-60 -z-10 pointer-events-none" />
      <SiteHeader />

      <main className="mx-auto w-full max-w-4xl px-6 pb-16 pt-12 sm:pt-20 flex-1">
        {regulationQuery.isPending && (
          <section className="rounded-3xl border border-border/60 bg-card p-12 text-center shadow-sm">
            <Loader2 className="w-8 h-8 mx-auto animate-spin text-muted-foreground" />
            <p className="mt-4 text-muted-foreground">Checking the rules for {town.name}…</p>
          </section>
        )}

        {regulationQuery.isError && <ErrorPanel />}

        {rules && rules.kind !== "none" && (
          <div className="space-y-8">
            <AnswerHero
              municipality={town.name}
              state={stateName}
              result={evaluate(rules.rule)}
              scope={rules.rule.scope}
              stateName={stateName}
              onRequestLocal={rules.kind === "state-only" ? () => scrollTo(requestRef) : undefined}
            />

            {rules.kind === "municipal" ? (
              <>
                <StatuteBlock blob={rules.rule} />
                {rules.state && (
                  <StatuteBlock
                    blob={rules.state}
                    variant="secondary"
                    eyebrow="For context"
                    title={`The ${stateName} statewide rules`}
                  />
                )}
              </>
            ) : (
              <>
                <StatuteBlock blob={rules.rule} variant="primary" />
                <div ref={requestRef}>
                  <RequestForm municipality={town.name} state={stateName} />
                </div>
              </>
            )}

            <LegalDisclaimer className="max-w-2xl mx-auto text-center" />

            <div ref={reportRef} className="space-y-6">
              {showReportForm ? (
                <RequestForm municipality={town.name} state={stateName} mode="correction" />
              ) : (
                <div className="text-center">
                  <Button
                    type="button"
                    variant="outline"
                    className="rounded-xl"
                    onClick={revealReportForm}
                  >
                    Report incorrect regulations
                  </Button>
                </div>
              )}
            </div>

            <div className="text-center">
              <StartOver label="← Check another town" />
            </div>
          </div>
        )}

        {rules?.kind === "none" && (
          <div className="space-y-8">
            <section className="rounded-3xl border border-border/60 bg-card p-8 sm:p-12 text-center shadow-sm">
              <p className="text-sm uppercase tracking-[0.2em] text-muted-foreground">
                {town.name}, {stateName}
              </p>
              <h1 className="font-serif text-4xl sm:text-6xl mt-4 leading-tight">
                We don't have verified data
                <br />
                for your town yet.
              </h1>
              <p className="mt-6 text-base sm:text-lg text-muted-foreground max-w-xl mx-auto leading-relaxed">
                We won't guess. Fireworks rules vary block by block, and getting it wrong can mean
                fines — or a scared neighbor at 1 AM. Let us know you'd like {town.name} added, and
                we'll do the work.
              </p>
            </section>
            <RequestForm municipality={town.name} state={stateName} />
            <div className="text-center">
              <StartOver label="← Try a different town" />
            </div>
          </div>
        )}
      </main>

      <SiteFooter />
    </div>
  );
}

function StartOver({ label, className = "" }: { label: string; className?: string }) {
  return (
    <Button asChild variant="ghost" className={`text-muted-foreground ${className}`}>
      <Link to="/">{label}</Link>
    </Button>
  );
}

function ErrorPanel() {
  return (
    <section className="rounded-3xl border border-destructive/40 bg-card p-8 sm:p-12 text-center shadow-sm">
      <h2 className="font-serif text-2xl sm:text-3xl">Something went sideways.</h2>
      <p className="mt-3 text-muted-foreground max-w-md mx-auto">{GENERIC_ERROR_MESSAGE}</p>
      <StartOver label="Start over" className="mt-6" />
    </section>
  );
}
