import { describe, expect, it } from "vitest";
import { requestInputSchema } from "./requests.schema";

const municipality = requestInputSchema.shape.municipality;

describe("requestInputSchema.municipality", () => {
  it("trims a typed town name", () => {
    expect(municipality.parse("  Kailua  ")).toBe("Kailua");
  });

  it("rejects a blank or spaces-only name with a readable message", () => {
    for (const value of ["", "   "]) {
      const result = municipality.safeParse(value);
      expect(result.success).toBe(false);
      expect(result.error?.issues[0]?.message).toBe("Please enter your city or town");
    }
  });

  it("accepts 200 characters and rejects 201 with a readable message", () => {
    expect(municipality.safeParse("a".repeat(200)).success).toBe(true);
    const result = municipality.safeParse("a".repeat(201));
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toBe(
      "Please keep the town name to 200 characters or fewer",
    );
  });
});
