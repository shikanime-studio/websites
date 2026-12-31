import type { Line } from "./changed-lines";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { changedLines, changedPlaces } from "./changed-lines";

/** From few lines, so that both texts have many in common. */
const text = fc.array(fc.constantFrom("a", "b", "c", "d"), { maxLength: 24 });
const without = (lines: readonly Line[], left: Line["_tag"]) =>
  lines.flatMap(({ _tag, text }) => (_tag === left ? [] : [text]));
const countOf = (lines: readonly Line[], tag: Line["_tag"]) =>
  lines.filter(({ _tag }) => _tag === tag).length;

/** The most lines that both have in the same order, by trying each way. */
function mostSame(a: readonly string[], b: readonly string[]): number {
  let row = a.map(() => 0);
  for (const other of b) {
    const next: number[] = [];
    a.forEach((one, at) => {
      const both = one === other ? (row[at - 1] ?? 0) + 1 : 0;
      next.push(Math.max(both, row[at] ?? 0, next[at - 1] ?? 0));
    });
    row = next;
  }
  return row.at(-1) ?? 0;
}

describe("changedLines", () => {
  it("holds both texts whole, and calls as little changed as it can", async () => {
    await fc.assert(
      fc.property(text, text, (before, after) => {
        const lines = changedLines(before, after);
        expect(without(lines, "added")).toEqual(before);
        expect(without(lines, "removed")).toEqual(after);
        expect(countOf(lines, "same")).toBe(mostSame(before, after));
      }),
      { numRuns: 500 },
    );
  });

  it("still holds both when they are long and share nothing", () => {
    const long = (word: string) =>
      Array.from({ length: 3000 }, (_, at) => `${word}${at}`);
    const [before, after] = [long("a"), long("b")];
    const lines = changedLines(before, after);
    expect(without(lines, "added")).toEqual(before);
    expect(without(lines, "removed")).toEqual(after);
  });
});

describe("changedPlaces", () => {
  it("shows every change, and only what is near one", async () => {
    const around = fc.nat({ max: 4 });
    await fc.assert(
      fc.property(text, text, around, (before, after, around) => {
        const lines = changedLines(before, after);
        const places = changedPlaces(lines, around);
        const shown = places.flat();
        const isChanged = ({ _tag }: Line) => _tag !== "same";
        expect(shown.filter(isChanged)).toEqual(lines.filter(isChanged));
        const near = lines.filter((_, at) =>
          lines
            .slice(Math.max(0, at - around), at + around + 1)
            .some(isChanged),
        );
        expect(shown).toEqual(near);
        expect(places.every((place) => place.some(isChanged))).toBe(true);
      }),
    );
  });
});
