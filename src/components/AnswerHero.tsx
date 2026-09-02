import { formatTimeRange, type AnswerResult } from "@/lib/answer";
import type { RegulationBlob } from "@/data/regulations";
import { Button } from "@/components/ui/button";

export function AnswerHero({
  municipality,
  state,
  result,
  scope,
  stateName,
  onRequestLocal,
}: {
  municipality: string;
  state: string;
  result: AnswerResult;
  scope: RegulationBlob["scope"];
  stateName?: string;
  /** Shown only for state-only answers: reveal the "add this town" form. */
  onRequestLocal?: () => void;
}) {
  const yes = result.legal;
  const stateOnly = scope === "state";
  return (
    <section className="relative isolate overflow-hidden rounded-[2.5rem] border border-border/60 bg-card shadow-sm">
      <div className="absolute inset-0 sparkler-bloom opacity-70 -z-10" aria-hidden />
      <div className="relative px-6 py-16 sm:py-24 text-center">
        <p className="text-sm sm:text-base uppercase tracking-[0.2em] text-muted-foreground">
          Today, in {municipality}, {state} —
        </p>
        <h1
          aria-live="polite"
          className="text-answer mt-6"
          style={{ color: yes ? "var(--yes)" : "var(--no)" }}
        >
          {yes ? "YES" : "NO"}
          {stateOnly && <span aria-hidden>*</span>}
          {stateOnly && <span className="sr-only"> — based on state rules only</span>}
        </h1>

        {result.legal ? (
          <p className="mt-8 font-serif text-3xl sm:text-5xl font-semibold tracking-tight">
            FROM {formatTimeRange(result.window.timeStart, result.window.timeEnd)}
          </p>
        ) : (
          <p className="mt-8 font-serif text-2xl sm:text-3xl font-medium max-w-xl mx-auto text-foreground/80">
            {result.reason === "always-illegal"
              ? "Consumer fireworks are not permitted here — any day of the year."
              : "Fireworks are not permitted here today."}
          </p>
        )}

        {result.legal && result.window.label && (
          <p className="mt-3 text-sm uppercase tracking-[0.15em] text-muted-foreground">
            {result.window.label}
          </p>
        )}

        {result.legal && result.carryover && (
          <p className="mt-4 text-sm text-muted-foreground">
            This window started yesterday and runs past midnight — it's still
            open right now.
          </p>
        )}

        {result.legal && !result.nowInside && (
          <p className="mt-4 text-sm text-muted-foreground">
            Note: it's currently outside the permitted window.
          </p>
        )}

        {stateOnly && (
          <div className="mt-10 mx-auto max-w-2xl rounded-2xl border border-border/60 bg-background/70 px-6 py-6 text-left sm:text-center">
            <p className="text-base sm:text-lg leading-relaxed text-foreground/80">
              <span aria-hidden className="text-foreground/60">* </span>
              We don't have a verified rule for{" "}
              <strong className="text-foreground font-semibold">
                {municipality}
              </strong>{" "}
              yet, so this answer is the{" "}
              <strong className="text-foreground font-semibold">
                statewide {stateName ?? state} rule
              </strong>
              . Your town may be stricter — please check locally before you light
              anything.
            </p>
            {onRequestLocal && (
              <Button
                type="button"
                variant="outline"
                onClick={onRequestLocal}
                className="mt-5 rounded-xl h-11 px-5"
              >
                Request the rules for {municipality}
              </Button>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
