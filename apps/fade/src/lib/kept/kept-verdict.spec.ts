import type { Agreed } from "./kept-verdict";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { verdictOn } from "./kept-verdict";

const digest = fc.constantFrom("a", "b", "c");
const maybe = fc.option(digest, { nil: undefined });
const since = fc.constantFrom("apart" as const, "deleted" as const);
const last: fc.Arbitrary<Agreed | undefined> = fc.option(
  fc.oneof(
    fc.record({ digest, since }, { requiredKeys: ["digest"] }),
    fc.constant({}),
  ),
  { nil: undefined },
);
const module = fc.record({ digest });
const there = fc.option(fc.oneof(module, since), { nil: undefined });
const sides = fc.record({ here: maybe, last, there });

describe("verdictOn", () => {
  it("leaves one alone that nobody syncs, whatever is there", async () => {
    await fc.assert(
      fc.property(digest, there, (here, there) => {
        expect(verdictOn({ here, last: undefined, there })).toBe("leave");
      }),
    );
  });

  it("writes only over what this device has seen", async () => {
    await fc.assert(
      fc.property(sides, (one) => {
        const verdict = verdictOn(one);
        if (typeof one.there !== "object") return;
        if (verdict === "send" || verdict === "delete there")
          expect(one.there.digest).toBe(one.last?.digest);
      }),
    );
  });

  it("takes or deletes here only what did not change here", async () => {
    await fc.assert(
      fc.property(sides, (one) => {
        const verdict = verdictOn(one);
        if (verdict === "delete here" || (verdict === "take" && one.here))
          expect(one.here).toBe(one.last?.digest);
      }),
    );
  });

  it("deletes nothing because a file is missing", async () => {
    await fc.assert(
      fc.property(digest, last, (here, last) => {
        fc.pre(last !== undefined && last.since === undefined);
        expect(verdictOn({ here, last, there: undefined })).toBe("send");
      }),
    );
  });

  it("keeps what is here of one that is no longer synced", async () => {
    await fc.assert(
      fc.property(maybe, digest, there, (here, digest, there) => {
        const asked = { digest, since: "apart" } as const;
        const verdict = verdictOn({ here, last: asked, there });
        expect(verdict).toBe(
          typeof there === "object" ? "part there" : "forget",
        );
        expect(verdictOn({ here, last: { digest }, there: "apart" })).toBe(
          "forget",
        );
      }),
    );
  });

  it("asks only when both sides have another one", async () => {
    await fc.assert(
      fc.property(sides, (one) => {
        const { here, last, there } = one;
        if (verdictOn(one) !== "choose" || typeof there !== "object") return;
        expect(new Set([here, last?.digest, there.digest]).size).toBe(3);
      }),
    );
  });
});
