import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { Phase, reduce } from "./phase";

const { Error: phaseError } = Phase;

const problem = fc.constantFrom("tooLarge", "full", "failed");
const phase = fc.oneof(
  fc.constant(Phase.Idle()),
  fc.constant(Phase.Uploading()),
  fc.webPath().map((url) => Phase.Done({ url })),
  problem.map((reason) => phaseError({ reason })),
);

describe("reduce", () => {
  it("uploads what fits, and nothing else, whatever came before", async () => {
    await fc.assert(
      fc.property(phase, fc.nat(), fc.nat(), (from, size, maxBytes) => {
        const { _tag } = reduce(from, { _tag: "pick", size, maxBytes });
        expect(_tag).toBe(size > maxBytes ? "Error" : "Uploading");
      }),
    );
  });

  it("carries the link or the reason, and forgets both on reset or while they wait", async () => {
    await fc.assert(
      fc.property(phase, fc.string(), problem, (from, text, reason) => {
        expect(reduce(from, { _tag: "linkReady", url: text })).toEqual(
          Phase.Done({ url: text }),
        );
        expect(reduce(from, { _tag: "fail", reason })).toEqual(
          phaseError({ reason }),
        );
        expect(reduce(from, { _tag: "wait" })).toEqual(Phase.Idle());
        expect(reduce(from, { _tag: "reset" })).toEqual(Phase.Idle());
      }),
    );
  });
});
