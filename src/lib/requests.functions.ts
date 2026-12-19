import { createServerFn } from "@tanstack/react-start";
import { requestInputSchema } from "@/lib/requests.schema";

/**
 * Record a user request for us to add rules for a municipality, or a report
 * that a town's rules are wrong. The work happens server-side in
 * src/lib/requests.server.ts.
 */
export const createMunicipalityRequest = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => requestInputSchema.parse(data))
  .handler(async ({ data }) => {
    const { submitMunicipalityRequest } = await import("@/lib/requests.server");
    return submitMunicipalityRequest(data);
  });
