export function LegalDisclaimer({ className = "" }: { className?: string }) {
  return (
    <p
      className={`text-xs sm:text-sm leading-relaxed text-muted-foreground ${className}`}
    >
      <strong className="text-foreground/80 font-semibold">
        This is information, not legal advice.
      </strong>{" "}
      Fireworks rules change, and enforcement varies by neighborhood, burn ban,
      and drought conditions. Always confirm with your city, county, or local
      fire marshal before lighting anything.
    </p>
  );
}
