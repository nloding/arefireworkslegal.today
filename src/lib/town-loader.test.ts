import { isNotFound } from "@tanstack/react-router";
import { describe, expect, it, vi } from "vitest";
import { loadTown } from "./town-loader";

const annArbor = { id: "MI:ann-arbor", state: "MI", name: "Ann Arbor" };

async function rejection(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
  } catch (error) {
    return error;
  }
  throw new Error("Expected the promise to reject");
}

describe("loadTown", () => {
  it("returns the town for a known address", async () => {
    const lookup = vi.fn().mockResolvedValue(annArbor);
    await expect(loadTown({ state: "mi", municipality: "ann-arbor" }, lookup)).resolves.toBe(
      annArbor,
    );
    expect(lookup).toHaveBeenCalledWith({ data: { state: "MI", slug: "ann-arbor" } });
  });

  it("accepts an uppercase state", async () => {
    const lookup = vi.fn().mockResolvedValue(annArbor);
    await loadTown({ state: "MI", municipality: "ann-arbor" }, lookup);
    expect(lookup).toHaveBeenCalledWith({ data: { state: "MI", slug: "ann-arbor" } });
  });

  it("throws notFound for an unknown town", async () => {
    const lookup = vi.fn().mockResolvedValue(null);
    const error = await rejection(loadTown({ state: "mi", municipality: "nowhere" }, lookup));
    expect(isNotFound(error)).toBe(true);
  });

  it.each([
    ["uppercase slug", "mi", "Ann-Arbor"],
    ["underscore in slug", "mi", "ann_arbor"],
    ["overlong slug", "mi", "a".repeat(121)],
    ["three-letter state", "mic", "ann-arbor"],
  ])("throws notFound without a lookup for a malformed address (%s)", async (_, state, slug) => {
    const lookup = vi.fn();
    const error = await rejection(loadTown({ state, municipality: slug }, lookup));
    expect(isNotFound(error)).toBe(true);
    expect(lookup).not.toHaveBeenCalled();
  });

  it("propagates lookup failures instead of treating them as not found", async () => {
    const failure = new Error("database unavailable");
    const lookup = vi.fn().mockRejectedValue(failure);
    const error = await rejection(loadTown({ state: "mi", municipality: "ann-arbor" }, lookup));
    expect(error).toBe(failure);
    expect(isNotFound(error)).toBe(false);
  });
});
