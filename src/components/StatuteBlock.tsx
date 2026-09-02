import ReactMarkdown from "react-markdown";
import { ExternalLink } from "lucide-react";
import type { RegulationBlob } from "@/data/regulations";

/** "Verified correct on DD/MM/YYYY." — day-first, as specified. */
function formatVerified(iso: string): string {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  if (!y || !m || !d) return iso;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(d)}/${pad(m)}/${y}`;
}

export function StatuteBlock({
  blob,
  variant = "primary",
  title,
  eyebrow,
}: {
  blob: RegulationBlob;
  /** "secondary" renders as background context beneath the operative rules. */
  variant?: "primary" | "secondary";
  title?: string;
  eyebrow?: string;
}) {
  const isState = blob.scope === "state";
  const heading = title ?? (isState ? "The statewide rules" : "The local rules");
  const secondary = variant === "secondary";

  return (
    <section
      className={
        secondary
          ? "mt-6 rounded-3xl border border-border/50 bg-card/60 p-7 sm:p-9"
          : "mt-10 rounded-3xl border border-border/60 bg-card p-8 sm:p-10 shadow-sm"
      }
    >
      {eyebrow && (
        <p className="mb-2 text-xs uppercase tracking-[0.18em] text-muted-foreground">
          {eyebrow}
        </p>
      )}
      <h2
        className={
          secondary
            ? "font-serif text-xl sm:text-2xl mb-4 text-foreground/85"
            : "font-serif text-2xl sm:text-3xl mb-4"
        }
      >
        {heading}
      </h2>
      <div className="prose prose-neutral max-w-none text-foreground/90 leading-relaxed [&_strong]:text-foreground [&_a]:text-primary [&_a]:underline [&_a]:decoration-lilac [&_a]:decoration-2 [&_a]:underline-offset-4">
        <ReactMarkdown>{blob.statuteText}</ReactMarkdown>
      </div>
      <a
        href={blob.statuteLink}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-8 inline-flex items-center gap-2 rounded-full bg-primary/15 hover:bg-primary/25 text-primary-foreground px-5 py-3 font-medium transition-colors border border-primary/30"
      >
        <span className="text-foreground">
          {isState ? "View the state statute" : "View the municipal code"}
        </span>
        <ExternalLink className="w-4 h-4 text-foreground" />
      </a>

      <footer className="mt-8 border-t border-border/60 pt-4 text-sm text-muted-foreground">
        {blob.verifiedOn
          ? `Verified correct on ${formatVerified(blob.verifiedOn)}.`
          : "We don't have a verification date on record for this rule."}
      </footer>
    </section>
  );
}
