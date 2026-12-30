import { Link } from "@tanstack/react-router";
import { LegalDisclaimer } from "@/components/LegalDisclaimer";

export function SiteFooter() {
  return (
    <footer className="border-t border-border/60 mt-16">
      <div className="mx-auto max-w-4xl px-6 py-10 space-y-4">
        <LegalDisclaimer />
        <p className="text-xs text-muted-foreground">
          <Link
            to="/why"
            className="underline decoration-lilac decoration-2 underline-offset-4 hover:text-foreground transition-colors"
          >
            Why does this matter?
          </Link>{" "}
          ·{" "}
          <Link
            to="/privacy"
            className="underline decoration-lilac decoration-2 underline-offset-4 hover:text-foreground transition-colors"
          >
            Privacy policy
          </Link>{" "}
          · Times shown use your device's clock.
        </p>
      </div>
    </footer>
  );
}
