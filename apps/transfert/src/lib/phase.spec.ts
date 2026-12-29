import { MaxFiles } from "@shikanime-studio/app/access/transfer";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { Phase, reduce, refusalOf } from "./phase";

const { Error: phaseError } = Phase;

const problem = fc.constantFrom(
  "tooMany",
  "empty",
  "tooLarge",
  "full",
  "failed",
);
const phase = fc.oneof(
  fc.constant(Phase.Idle()),
  fc.constant(Phase.Uploading()),
  fc.webPath().map((url) => Phase.Done({ url })),
  problem.map((reason) => phaseError({ reason })),
);

const files = fc.array(
  fc.record({ name: fc.string(), size: fc.nat({ max: 1000 }) }),
  { minLength: 1, maxLength: 2 * MaxFiles, size: "max" },
);
const full = files.map((all) =>
  all.map(({ name, size }) => ({ name, size: size + 1 })),
);

describe("refusalOf", () => {
  it("lets exactly those through that a link holds", async () => {
    await fc.assert(
      fc.property(fc.oneof(files, full), fc.nat(100_000), (all, maxBytes) => {
        const total = all.reduce((sum, { size }) => sum + size, 0);
        expect(refusalOf(all, maxBytes) === null).toBe(
          all.length <= MaxFiles &&
            all.every(({ size }) => size > 0) &&
            total <= maxBytes,
        );
      }),
    );
  });

  it("names a file that is empty, when it says so", async () => {
    await fc.assert(
      fc.property(files, fc.nat(100_000), (all, maxBytes) => {
        const refusal = refusalOf(all, maxBytes);
        if (refusal?.reason !== "empty") return;
        expect(all).toContainEqual({ name: refusal.name, size: 0 });
      }),
    );
  });
});

describe("reduce", () => {
  it("uploads what fits, and nothing else, whatever came before", async () => {
    await fc.assert(
      fc.property(phase, files, fc.nat(100_000), (from, all, maxBytes) => {
        const { _tag } = reduce(from, { _tag: "pick", files: all, maxBytes });
        expect(_tag).toBe(refusalOf(all, maxBytes) ? "Error" : "Uploading");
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
