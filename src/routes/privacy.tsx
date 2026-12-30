import { createFileRoute } from "@tanstack/react-router";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { canonicalHead } from "@/lib/seo";

export const Route = createFileRoute("/privacy")({
  head: () => ({
    meta: [
      { title: "Privacy policy — Are Fireworks Legal Today?" },
      {
        name: "description",
        content: "What we collect, why we keep it, and how to request deletion of your submission.",
      },
      ...canonicalHead("/privacy").meta,
    ],
    links: canonicalHead("/privacy").links,
  }),
  component: PrivacyPage,
});

function PrivacyPage() {
  return (
    <div className="min-h-screen relative">
      <div className="absolute inset-x-0 top-0 h-[360px] sparkler-bloom opacity-50 -z-10 pointer-events-none" />
      <SiteHeader />
      <main className="mx-auto max-w-2xl px-6 pb-16 pt-12 sm:pt-20">
        <h1 className="font-serif text-4xl sm:text-6xl leading-[1.05] tracking-tight">
          Privacy policy
        </h1>
        <p className="mt-4 text-sm text-muted-foreground">
          Updated: <time dateTime="2026-12-30">December 30, 2026</time>
        </p>
        <div className="mt-10 space-y-6 leading-relaxed text-foreground/85">
          <p>
            Are Fireworks Legal Today? is operated by Nathan Loding. Contact:{" "}
            <a
              href="mailto:arefireworkslegaltoday@gmail.com"
              className="underline underline-offset-4 hover:text-foreground"
            >
              arefireworkslegaltoday@gmail.com
            </a>
            .
          </p>
          <section aria-labelledby="collection">
            <h2 id="collection" className="font-serif text-2xl mb-3">
              What we collect and why
            </h2>
            <p>
              When you request a town or report a correction, we store your email address, town and
              state, submission type, any details you provide, and the submission time. We use this
              information to review your submission, prevent abuse, and contact you about it when
              needed. We also store a hashed version of your IP address to limit spam and abuse; our
              submission database does not store your raw IP address.
            </p>
          </section>
          <section aria-labelledby="sharing">
            <h2 id="sharing" className="font-serif text-2xl mb-3">
              Who receives it
            </h2>
            <div className="space-y-4">
              <p>
                Cloudflare hosts the site, and Supabase stores submissions. These providers process
                information needed to operate and secure the service, including technical logs that
                may contain IP addresses. Google receives your IP address and browser request
                information when your browser loads Google Fonts.
              </p>
              <p>
                We may create a public GitHub issue containing the town, state, submission type, and
                time. We exclude your email, message details, and IP hash from these issues.
              </p>
              <p>
                We do not sell personal information, use it for advertising, or send marketing
                emails. We may disclose information when legally required.
              </p>
            </div>
          </section>
          <section aria-labelledby="retention">
            <h2 id="retention" className="font-serif text-2xl mb-3">
              How long we keep it
            </h2>
            <p>
              We clear IP hashes older than 24 hours twice daily. Hashes are normally retained for
              up to 36 hours. We delete submission records after 12 months, with cleanup twice
              daily. Infrastructure logs and backups follow our providers’ retention schedules.
            </p>
          </section>
          <section aria-labelledby="choices">
            <h2 id="choices" className="font-serif text-2xl mb-3">
              Your choices
            </h2>
            <p>
              Email{" "}
              <a
                href="mailto:arefireworkslegaltoday@gmail.com"
                className="underline underline-offset-4 hover:text-foreground"
              >
                arefireworkslegaltoday@gmail.com
              </a>{" "}
              to request access, correction, or deletion of your submission, or to stop further
              contact. We may ask you to verify ownership of the email address.
            </p>
          </section>
          <p>We will update this page when our practices change.</p>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
