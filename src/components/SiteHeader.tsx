import { Link } from "@tanstack/react-router";

export function SiteHeader({
  onLogoClick,
}: {
  onLogoClick?: () => void;
}) {
  return (
    <header className="sticky top-0 z-40 backdrop-blur-md bg-background/70 border-b border-border/60">
      <div className="mx-auto max-w-6xl px-6 py-4 flex items-center justify-between gap-4">
        <Link
          to="/"
          onClick={onLogoClick}
          className="group flex items-center gap-2.5"
        >
          <SparkMark />
          <span className="font-serif text-lg sm:text-xl leading-none tracking-tight">
            Are Fireworks Legal Today?
          </span>
        </Link>
        <Link
          to="/why"
          className="text-sm sm:text-base font-medium text-muted-foreground hover:text-foreground underline decoration-lilac decoration-2 underline-offset-4 transition-colors"
        >
          Why does this matter?
        </Link>
      </div>
    </header>
  );
}

function SparkMark() {
  return (
    <svg
      viewBox="0 0 32 32"
      className="w-7 h-7 shrink-0"
      aria-hidden="true"
    >
      <g stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" className="text-lilac">
        <line x1="16" y1="4" x2="16" y2="10" />
        <line x1="16" y1="22" x2="16" y2="28" />
        <line x1="4" y1="16" x2="10" y2="16" />
        <line x1="22" y1="16" x2="28" y2="16" />
        <line x1="7" y1="7" x2="11" y2="11" />
        <line x1="21" y1="21" x2="25" y2="25" />
        <line x1="25" y1="7" x2="21" y2="11" />
        <line x1="11" y1="21" x2="7" y2="25" />
      </g>
      <circle cx="16" cy="16" r="3" className="fill-blush" />
    </svg>
  );
}
