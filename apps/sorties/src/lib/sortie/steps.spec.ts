import { describe, expect, it } from "vitest";
import { SORTIE_STATUSES } from "./sortie";
import { stepsTo } from "./steps";

describe("stepsTo", () => {
  it.each(SORTIE_STATUSES)("has %s after what is done", (status) => {
    const steps = stepsTo(status);
    expect(steps.map(({ key }) => key)).toEqual(SORTIE_STATUSES);
    const at = SORTIE_STATUSES.indexOf(status);
    expect(steps[at]?.state).toBe(status === "delivered" ? "done" : "current");
    expect(steps.slice(0, at).every(({ state }) => state === "done")).toBe(
      true,
    );
    expect(steps.slice(at + 1).every(({ state }) => state === "upcoming")).toBe(
      true,
    );
  });
});
