import type { StudioSettingsList } from "./sections";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { sectionAddress, sectionInAddress, sectionNamed } from "./sections";

const word = fc.stringMatching(/^[a-z][a-z-]{0,9}$/);
const search = fc
  .dictionary(
    word.filter((key) => key !== sectionInAddress),
    word,
    { maxKeys: 3 },
  )
  .map((rest) => new URLSearchParams(rest).toString());

const entry = fc.record({
  id: word,
  title: word,
  hint: word,
  icon: fc.constant(null),
});
const lists: fc.Arbitrary<StudioSettingsList[]> = fc
  .uniqueArray(
    fc.oneof(
      entry.map((one) => ({ ...one, content: one.id })),
      entry.map((one) => ({ ...one, href: `/${one.id}` })),
    ),
    { selector: ({ id }) => id, maxLength: 9 },
  )
  .map((all) =>
    [0, 1, 2].map((at) => ({
      title: String(at),
      entries: all.filter((_, index) => index % 3 === at),
    })),
  );

describe("the address of a section", () => {
  it("names it, and keeps the rest of the search", async () => {
    await fc.assert(
      fc.property(search, word, word, (rest, before, section) => {
        const opened = sectionAddress("/settings", rest, before);
        const url = new URL(
          sectionAddress(
            "/settings",
            new URL(opened, "https://a.b").search,
            section,
          ),
          "https://a.b",
        );
        expect(url.pathname).toBe("/settings");
        expect(url.searchParams.getAll(sectionInAddress)).toEqual([section]);
        // Closing it leaves what was there before it was opened.
        expect(sectionAddress("/settings", url.search)).toBe(
          rest ? `/settings?${rest}` : "/settings",
        );
      }),
    );
  });
});

describe("the section by a name", () => {
  it("is that one, and never a page or one that is not there", async () => {
    await fc.assert(
      fc.property(lists, word, (all, other) => {
        const entries = all.flatMap((list) => list.entries);
        for (const one of entries) {
          expect(sectionNamed(all, one.id)).toBe(
            "content" in one ? one : undefined,
          );
        }
        if (!entries.some(({ id }) => id === other)) {
          expect(sectionNamed(all, other)).toBeUndefined();
        }
      }),
    );
  });
});
