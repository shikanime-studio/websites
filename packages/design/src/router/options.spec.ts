import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { movesPage, placesPage } from "./options";

describe("the view transition", async () => {
  it("runs from one page to another, unless the browser showed it", async () => {
    await fc.assert(
      fc.property(
        fc.boolean(),
        fc.boolean(),
        fc.boolean(),
        (isFirst, pathChanged, isShown) => {
          const change = isFirst
            ? { pathChanged }
            : { fromLocation: {}, pathChanged };
          expect(movesPage(change, isShown)).toBe(
            !isFirst && pathChanged && !isShown,
          );
        },
      ),
    );
  });
});

describe("the place on a page", () => {
  it("is the router's to choose, unless one reads the first page already", async () => {
    await fc.assert(
      fc.property(fc.boolean(), fc.nat(), (isFirst, scrolled) => {
        expect(placesPage(isFirst, scrolled)).toBe(!(isFirst && scrolled > 0));
      }),
    );
  });
});
