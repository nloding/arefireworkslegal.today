/** Shown to visitors whenever a request fails for a reason they can't act on. */
export const GENERIC_ERROR_MESSAGE = "Something went wrong. Please try again in a moment.";

/** An error whose message is written for visitors and is safe to show them. */
export class PublicError extends Error {
  override name = "PublicError";
}

/**
 * Server side: log a failed server function's error and return the error the
 * client may receive. Anything other than a PublicError is replaced, so
 * database messages, configuration names, and validation dumps stay in the logs.
 */
export function toClientError(error: unknown, operation: string): Error {
  if (error instanceof PublicError) return error;
  try {
    console.error(`[${operation}] failed:`, error);
  } catch {
    // Node's console throws while inspecting some errors (e.g. a Zod v3
    // ZodError); log the text instead so the generic error is still returned.
    console.error(`[${operation}] failed:`, String(error));
  }
  return new Error(GENERIC_ERROR_MESSAGE);
}
