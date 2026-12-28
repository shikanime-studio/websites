import { Cause } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { failureOf, Failures } from "./failures";

const failed = (_tag: string) => Cause.fail({ _tag });

describe("failureOf", () => {
  it.each(Failures)("tells what %s means", (tag, words) => {
    expect(failureOf(failed(tag))).toBe(words);
  });

  it("says no more than that it failed for anything else", async () => {
    const known = new Set<string>(Failures.map(([tag]) => tag));
    const other = fc.string().filter((tag) => !known.has(tag));
    await fc.assert(
      fc.property(other, fc.anything(), (tag, thrown) => {
        expect(failureOf(failed(tag))).toBe("export.failed");
        expect(failureOf(Cause.die(thrown))).toBe("export.failed");
      }),
    );
  });
});
