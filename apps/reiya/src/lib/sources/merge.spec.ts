import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { mergeLinks, mergeValue } from "./merge";

// Few of them, so that some are the same.
const value = fc.option(fc.constantFrom("a", "b", "c"));
const links = fc.uniqueArray(fc.nat(6));

describe("a value that a source and a person may both change", () => {
  it("follows the source until someone changes it, and then stays", async () => {
    await fc.assert(
      fc.property(value, value, value, (now, before, today) => {
        const merged = mergeValue(now, before, today);
        expect(merged).toBe(now === before ? today : now);
        // Read again, the same answer changes nothing.
        if (now === before) {
          expect(mergeValue(merged, today, today)).toBe(merged);
        }
      }),
    );
  });
});

describe("links that a source and a person may both change", () => {
  it("touches only those that the source changed", async () => {
    await fc.assert(
      fc.property(links, links, links, (now, before, today) => {
        const { added, removed } = mergeLinks(before, today);
        const after = new Set(now);
        for (const link of removed) after.delete(link);
        for (const link of added) after.add(link);
        for (const link of new Set([...now, ...before, ...today])) {
          const isSame = before.includes(link) === today.includes(link);
          expect(after.has(link)).toBe((isSame ? now : today).includes(link));
        }
      }),
    );
  });
});
