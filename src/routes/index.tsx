import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMemo, useRef, useState } from "react";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { StateSelect } from "@/components/StateSelect";
import { MunicipalityCombobox } from "@/components/MunicipalityCombobox";
import { RequestForm } from "@/components/RequestForm";
import { Button } from "@/components/ui/button";
import { STATES } from "@/data/states";
import type { Municipality } from "@/data/municipalities";
import { slugFromMunicipalityId } from "@/lib/municipality-url";
import { canonicalHead } from "@/lib/seo";

export const Route = createFileRoute("/")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Are Fireworks Legal Today? Check Your Town's Rules" },
      {
        name: "description",
        content:
          "Pick your state and town to see whether fireworks are legal there today, the exact permitted hours, and the local statute behind the answer.",
      },
      { property: "og:title", content: "Are Fireworks Legal Today?" },
      {
        property: "og:description",
        content:
          "A calm, plain-language answer for a loud question — real local rules, real hours, no guessing.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      ...canonicalHead("/").meta,
    ],
    links: canonicalHead("/").links,
  }),
  component: Index,
});

function Index() {
  const navigate = useNavigate();
  const [state, setState] = useState<string | null>(null);
  const [municipality, setMunicipality] = useState<Municipality | null>(null);
  const [requestOpen, setRequestOpen] = useState(false);
  const requestRef = useRef<HTMLDivElement>(null);

  const stateName = useMemo(() => STATES.find((s) => s.code === state)?.name ?? "", [state]);

  const submit = () => {
    if (!municipality || !state) return;
    navigate({
      to: "/$state/$municipality",
      params: {
        state: state.toLowerCase(),
        municipality: slugFromMunicipalityId(municipality.id),
      },
    });
  };

  const openRequest = () => {
    setRequestOpen(true);
    requestAnimationFrame(() =>
      requestRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }),
    );
  };

  return (
    <div className="min-h-screen relative flex flex-col">
      <div className="absolute inset-x-0 top-0 h-[520px] sparkler-bloom opacity-60 -z-10 pointer-events-none" />
      <SiteHeader />

      <main className="mx-auto w-full max-w-4xl px-6 pb-16 pt-12 sm:pt-20 flex-1">
        <div className="text-center">
          <h1 className="font-serif text-4xl sm:text-6xl leading-[1.05] tracking-tight max-w-3xl mx-auto">
            Let's find out if fireworks are legal in your town today.
          </h1>
          <p className="mt-6 text-base sm:text-lg text-muted-foreground max-w-xl mx-auto leading-relaxed">
            A quiet answer for a loud question. Pick your state, then your city or town — we'll tell
            you what the local statute actually says.
          </p>

          <div className="mt-14 text-left max-w-lg mx-auto space-y-5">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-[0.15em] text-muted-foreground mb-2">
                1 · Your state
              </label>
              <StateSelect
                value={state}
                onChange={(v) => {
                  setState(v);
                  setMunicipality(null);
                  setRequestOpen(false);
                }}
              />
            </div>

            {state && (
              <div className="animate-in fade-in slide-in-from-bottom-2 duration-500">
                <label className="block text-xs font-semibold uppercase tracking-[0.15em] text-muted-foreground mb-2">
                  2 · Your city or town in {stateName}
                </label>
                <MunicipalityCombobox
                  state={state}
                  stateName={stateName}
                  value={municipality}
                  onChange={setMunicipality}
                />
              </div>
            )}

            <Button
              onClick={submit}
              disabled={!state || !municipality}
              className="w-full h-16 text-lg font-serif rounded-2xl bg-primary hover:bg-primary/90 text-primary-foreground shadow-lg shadow-lilac/20 disabled:opacity-40"
            >
              Are Fireworks Legal Today?
            </Button>

            {state && (
              <div className="text-center">
                <Button
                  type="button"
                  variant="link"
                  aria-expanded={requestOpen}
                  onClick={openRequest}
                  className="h-auto whitespace-normal"
                >
                  Can't find your city or town? Request it here!
                </Button>
              </div>
            )}

            {state && requestOpen && (
              <div ref={requestRef} className="scroll-mt-24">
                <RequestForm state={stateName} />
              </div>
            )}
          </div>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
