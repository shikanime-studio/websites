import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { headingIds } from "./heading-ids";

const title = fc.oneof(
  fc.constantFrom("Notes", "notes", "Notes 1", "notes-1", "", "写真"),
  fc.string({ unit: "grapheme" }),
);

describe("the ids of titles", () => {
  it("are never the same on one page", async () => {
    await fc.assert(
      fc.property(fc.array(title), (titles) => {
        const ids = titles.map(headingIds());
        expect(new Set(ids).size).toBe(ids.length);
      }),
    );
  });

  it("are the ones that GitHub writes", () => {
    const titles = [
      ...["What's new?", "  The `pnpm dev` way", "Été & hiver", "写真を選ぶ。"],
      ...["What's new?", "a_b-c", "Whats new", "👩‍💻 Code"],
    ];
    expect(titles.map(headingIds())).toEqual([
      ...["whats-new", "--the-pnpm-dev-way", "été--hiver", "写真を選ぶ"],
      ...["whats-new-1", "a_b-c", "whats-new-2", "-code"],
    ]);
  });
});
