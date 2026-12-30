import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { readingOrder } from "./order";

/** Folders that all have a page, as the site asks for. */
const pages = fc
  .uniqueArray(
    fc.array(fc.constantFrom("a", "b", "c"), { minLength: 1, maxLength: 3 }),
    { selector: (words) => words.join("/") },
  )
  .map((all) => [
    ...new Set(
      all
        .flatMap((words) =>
          Array.from({ length: words.length + 1 }, (_, length) =>
            words.slice(0, length).join("/"),
          ),
        )
        .concat(""),
    ),
  ])
  .chain((paths) =>
    fc.tuple(
      ...paths.map((path) => fc.nat(5).map((position) => ({ path, position }))),
    ),
  );

describe("readingOrder", () => {
  it("has every page once, after the page of its folder", async () => {
    await fc.assert(
      fc.property(pages, (all) => {
        const order = readingOrder(all).map(({ path }) => path);
        expect(order.toSorted()).toEqual(
          all.map(({ path }) => path).toSorted(),
        );
        for (const [index, path] of order.entries()) {
          const parent = path.slice(0, Math.max(0, path.lastIndexOf("/")));
          if (path !== "") expect(order.indexOf(parent)).toBeLessThan(index);
        }
      }),
    );
  });

  it("goes by position within a folder", async () => {
    await fc.assert(
      fc.property(pages, (all) => {
        const top = readingOrder(all).filter(
          ({ path }) => path !== "" && !path.includes("/"),
        );
        const positions = top.map(({ position }) => position);
        expect(positions).toEqual(positions.toSorted((a, b) => a - b));
      }),
    );
  });
});
