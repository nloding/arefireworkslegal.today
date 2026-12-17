import { z } from "zod";

/** "add" = please add this town. "correction" = these rules look wrong. */
export const requestKindSchema = z.enum(["add", "correction"]);
export type RequestKind = z.infer<typeof requestKindSchema>;

export const requestInputSchema = z.object({
  municipality: z
    .string()
    .trim()
    .min(1, "Please enter your city or town")
    .max(200, "Please keep the town name to 200 characters or fewer"),
  state: z.string().trim().min(1).max(200),
  kind: requestKindSchema.default("add"),
  email: z.string().trim().email("Please enter a valid email").max(255),
  details: z.string().trim().max(2000).optional(),
  /** Must stay empty — bots fill it in. */
  website: z.string().max(0).optional(),
});

/** Max requests one email may submit per rolling window. */
export const RATE_LIMIT_MAX = 5;
export const RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000;

export const DUPLICATE_MESSAGE = "You've already requested this town — we have you on the list.";
export const RATE_LIMIT_MESSAGE =
  "That's a lot of requests in a short time. Please try again in an hour.";
