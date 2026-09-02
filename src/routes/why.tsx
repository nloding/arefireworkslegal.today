import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteHeader } from "@/components/SiteHeader";
import { canonicalHead } from "@/lib/seo";

export const Route = createFileRoute("/why")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Why does this matter? — Are Fireworks Legal Today?" },
      {
        name: "description",
        content:
          "An honest, empathetic look at why fireworks laws exist — and why following them is an act of care for your neighbors.",
      },
      { property: "og:title", content: "Why fireworks laws matter" },
      {
        property: "og:description",
        content:
          "For the veteran, the sleeping baby, the anxious dog, the tinder-dry hillside — a few reasons to check before you light the fuse.",
      },
      ...canonicalHead("/why").meta,
    ],
    links: canonicalHead("/why").links,
  }),
  component: WhyPage,
});

function WhyPage() {
  return (
    <div className="min-h-screen relative">
      <div className="absolute inset-x-0 top-0 h-[360px] sparkler-bloom opacity-50 -z-10 pointer-events-none" />
      <SiteHeader />

      <main className="mx-auto max-w-2xl px-6 pb-24 pt-12 sm:pt-20">
        <p className="text-sm uppercase tracking-[0.2em] text-muted-foreground text-center">
          A short essay
        </p>
        <h1 className="mt-4 font-serif text-4xl sm:text-6xl leading-[1.05] tracking-tight text-center">
          Why does this matter?
        </h1>

        <div className="mt-14 space-y-8 text-lg leading-[1.75] text-foreground/85 font-sans">
          <p>
            Fireworks are wonderful. That's the honest starting point. The pop of
            color against a summer sky, the collective gasp on a rooftop, the
            smell of gunpowder mixing with grill smoke — it's genuinely one of
            the few times a whole neighborhood looks up at the same thing and
            smiles.
          </p>

          <p>
            But every one of those bright bursts lands somewhere. Sometimes it
            lands on the person who reflexively drops to a kitchen floor because
            their body still remembers Fallujah. Sometimes it lands on the
            three-month-old whose parents were finally getting three hours of
            sleep. Sometimes on the dog who's been trembling in the bathtub for
            an hour. Sometimes on the dry hillside behind a suburb in July.
          </p>

          <h2 className="font-serif text-2xl sm:text-3xl pt-4">
            Laws are usually a shorthand for grief.
          </h2>
          <p>
            When you read a municipal fireworks ordinance, you're often reading
            the residue of something that already went wrong here. A fire that
            took a home. A veteran who moved away because the Fourth became
            unbearable. A child who lost fingers on a driveway. Cities don't
            legislate for fun; they legislate after something.
          </p>
          <p>
            That's why the rules feel oddly specific — 11:00 AM to 11:45 PM,
            only on these dates, only these types. Someone sat in a council
            meeting and negotiated those numbers. They're a compromise between
            the celebration and the cost.
          </p>

          <h2 className="font-serif text-2xl sm:text-3xl pt-4">
            Following them is a small, quiet act of care.
          </h2>
          <p>
            It's easy to feel like a rule is about you — about being told what
            you can and can't do on your own property. But a fireworks ordinance
            is almost never about the person lighting the fuse. It's about the
            windows within earshot. And that's most windows.
          </p>
          <p>
            Checking the rules for your town, waiting a few days for the
            permitted window, keeping to the permitted hours — none of it is
            heroic. It's just noticing that other people live here too, and
            deciding they matter.
          </p>

          <h2 className="font-serif text-2xl sm:text-3xl pt-4">
            If you want to celebrate, celebrate.
          </h2>
          <p>
            Go to the public show. Bring the good camera. Cook the ridiculous
            amount of food. Text your combat-veteran friend a couple days early
            so they can plan the weekend somewhere quiet. Keep the sparklers to
            the driveway between eight and ten. If your town says no, take that
            seriously; there's almost always a reason written into the code.
          </p>
          <p>
            That's the whole thing. Check first. Be a good neighbor. Enjoy the
            show.
          </p>
        </div>

        <div className="mt-16 text-center">
          <Link
            to="/"
            className="inline-flex items-center gap-2 rounded-full bg-primary/15 hover:bg-primary/25 border border-primary/30 px-6 py-3 font-medium transition-colors"
          >
            ← Check your town
          </Link>
        </div>
      </main>
    </div>
  );
}
