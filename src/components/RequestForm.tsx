import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { createMunicipalityRequest } from "@/lib/requests.functions";

const schema = z.object({
  email: z.string().trim().email("Please enter a valid email").max(255),
  details: z.string().trim().max(2000).optional(),
  website: z.string().max(0).optional(),
});

type FormValues = z.infer<typeof schema>;

export function RequestForm({
  municipality,
  state,
  mode = "add",
}: {
  municipality: string;
  state: string;
  /** "add" = please add this town. "correction" = these rules look wrong. */
  mode?: "add" | "correction";
}) {
  const isCorrection = mode === "correction";
  const [submitted, setSubmitted] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { email: "", details: "", website: "" },
  });

  const submitRequest = useServerFn(createMunicipalityRequest);

  const onSubmit = async (values: FormValues) => {
    try {
      const result = await submitRequest({
        data: {
          municipality,
          state,
          kind: mode,
          email: values.email,
          details: values.details?.trim() ? values.details : undefined,
          website: values.website || undefined,
        },
      });
      setSubmitted(true);
      toast.success(
        result.duplicate
          ? isCorrection
            ? "We already have this report"
            : "You're already on the list"
          : isCorrection
            ? "Report received"
            : "Request received",
        {
          description: isCorrection
            ? `Thank you — we'll re-check the rules for ${municipality}.`
            : `We'll email you when ${municipality} is added.`,
        },
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : "Something went wrong.";
      toast.error("Couldn't send your request", { description: message });
    }
  };

  if (submitted) {
    return (
      <div className="rounded-3xl border border-border/60 bg-card p-8 sm:p-10 text-center shadow-sm">
        <h2 className="font-serif text-2xl sm:text-3xl">Thank you.</h2>
        <p className="mt-3 text-muted-foreground max-w-md mx-auto">
          {isCorrection
            ? `We'll re-check the rules for ${municipality} and email you once they've been reviewed. Flagging bad data genuinely helps — nobody should be fined over a mistake on our page.`
            : `We'll let you know the moment ${municipality} is in our database. Every submission genuinely helps — communities are safer when people can find real answers quickly.`}
        </p>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      className="rounded-3xl border border-border/60 bg-card p-8 sm:p-10 shadow-sm space-y-6"
    >
      <div>
        <h2 className="font-serif text-2xl sm:text-3xl">
          {isCorrection
            ? `Report incorrect rules for ${municipality}`
            : `Help us add ${municipality}`}
        </h2>
        <p className="mt-2 text-muted-foreground">
          {isCorrection
            ? "Tell us what's wrong and, if you can, where the correct rule lives. We'll verify it against the source and update the page."
            : "Leave your email and we'll notify you the moment we have verified rules for this town. If you know the local statute, share what you can — it speeds things up for everyone."}
        </p>
      </div>

      {/* Honeypot — hidden from people, irresistible to bots. */}
      <div className="hidden" aria-hidden>
        <label htmlFor="website">Website</label>
        <input id="website" tabIndex={-1} autoComplete="off" {...register("website")} />
      </div>

      <div className="space-y-2">
        <Label htmlFor="email" className="text-sm font-medium">
          Your email
        </Label>
        <Input
          id="email"
          type="email"
          placeholder="you@example.com"
          className="h-12 bg-background border-border/70 rounded-xl"
          {...register("email")}
        />
        <p className="text-xs text-muted-foreground">
          {isCorrection
            ? `Only used to follow up on this report about ${municipality}. Never shared, never marketed.`
            : `Only used to notify you when ${municipality} is added. Never shared, never marketed.`}
        </p>
        {errors.email && (
          <p className="text-sm text-destructive">{errors.email.message}</p>
        )}
      </div>

      <div className="space-y-2">
        <Label htmlFor="details" className="text-sm font-medium">
          {isCorrection ? "What's wrong?" : "Anything you can tell us"}{" "}
          <span className="text-muted-foreground font-normal">(optional)</span>
        </Label>
        <Textarea
          id="details"
          rows={5}
          placeholder={
            isCorrection
              ? "Which part is wrong — the dates, the hours, the statute text? A link to the correct rule helps most."
              : "Links to the statute, the town website, a PDF of the ordinance — whatever helps."
          }
          className="bg-background border-border/70 rounded-xl resize-none"
          {...register("details")}
        />
        {errors.details && (
          <p className="text-sm text-destructive">{errors.details.message}</p>
        )}
      </div>

      <Button
        type="submit"
        disabled={isSubmitting}
        className="w-full h-12 text-base rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground"
      >
        {isSubmitting ? "Sending…" : isCorrection ? "Send report" : "Send request"}
      </Button>
    </form>
  );
}
