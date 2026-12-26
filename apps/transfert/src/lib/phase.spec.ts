import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { Phase, reduce } from "./phase";

const { Error: phaseError } = Phase;

const phase = fc.oneof(
  fc.constant(Phase.Idle()),
  fc.constant(Phase.Uploading()),
  fc.webPath().map((url) => Phase.Done({ url })),
  fc.string().map((message) => phaseError({ message })),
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

  it("carries the link or the message, and forgets both on reset", async () => {
    await fc.assert(
      fc.property(phase, fc.string(), (from, text) => {
        expect(reduce(from, { _tag: "linkReady", url: text })).toEqual(
          Phase.Done({ url: text }),
        );
        expect(reduce(from, { _tag: "fail", message: text })).toEqual(
          phaseError({ message: text }),
        );
        expect(reduce(from, { _tag: "reset" })).toEqual(Phase.Idle());
      }),
    );
  });
});
