import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { besides, inGroups } from "./groups";

const pages = fc.uniqueArray(
  fc.record({
    path: fc.string(),
    group: fc.option(fc.constantFrom("Begin", "Share"), { nil: undefined }),
  }),
  { selector: ({ path }) => path },
);

describe("inGroups", () => {
  it("keeps every page and the order", async () => {
    await fc.assert(
      fc.property(pages, (all) => {
        expect(inGroups(all).flatMap(({ pages }) => pages)).toEqual(all);
      }),
    );
  });

  it("starts a new group only where the name changes", async () => {
    await fc.assert(
      fc.property(pages, (all) => {
        const groups = inGroups(all);
        for (const [index, { name, pages }] of groups.entries()) {
          expect(pages.every(({ group }) => group === name)).toBe(true);
          if (index > 0) expect(groups[index - 1]?.name).not.toBe(name);
        }
      }),
    );
  });
});

describe("besides", () => {
  it("leads from page to page and back", async () => {
    await fc.assert(
      fc.property(pages, (all) => {
        for (const page of all) {
          const { after } = besides(all, page.path);
          if (after) expect(besides(all, after.path).before).toBe(page);
          else expect(all.at(-1)).toBe(page);
        }
      }),
    );
  });

  it("knows nothing around a page that there is not", async () => {
    await fc.assert(
      fc.property(pages, fc.string(), (all, path) => {
        fc.pre(all.every((page) => page.path !== path));
        expect(besides(all, path)).toEqual({});
      }),
    );
  });
});
