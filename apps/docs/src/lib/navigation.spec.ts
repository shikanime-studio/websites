import type { Page } from "./navigation";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { name } from "./addresses-fixture";
import {
  leadsTo,
  neighborsOf,
  pagesBelow,
  readingOrder,
  trailOf,
} from "./navigation";

const page = (path: string) =>
  fc.record({
    path: fc.constant(path),
    label: fc.string(),
    position: fc.integer({ min: 1, max: 9 }),
  });

/** A section where every folder has a page that opens it, in any order. */
const section = fc
  .uniqueArray(fc.tuple(name, fc.uniqueArray(name, { maxLength: 4 })), {
    selector: ([folder]) => folder,
    maxLength: 5,
  })
  .map((folders) => [
    "section",
    ...folders.flatMap(([folder, files]) => [
      `section/${folder}`,
      ...files.map((file) => `section/${folder}/${file}`),
    ]),
  ])
  .chain((paths) => fc.tuple(...paths.map(page)))
  .chain((pages) =>
    fc.shuffledSubarray(pages, {
      minLength: pages.length,
      maxLength: pages.length,
    }),
  );

const withOne = section.chain((pages) =>
  fc.tuple(fc.constant<Page[]>(pages), fc.constantFrom(...pages)),
);

describe("the pages of a section", () => {
  it("are all read once, its first page first", async () => {
    await fc.assert(
      fc.property(section, (pages) => {
        const order = readingOrder(pages, "section");
        expect(order[0]?.path).toBe("section");
        expect(new Set(order)).toEqual(new Set(pages));
        expect(order).toHaveLength(pages.length);
      }),
    );
  });

  it("stand by their position below the page that opens their folder", async () => {
    await fc.assert(
      fc.property(withOne, ([pages, { path }]) => {
        const positions = pagesBelow(pages, path).map((one) => one.position);
        expect(positions).toEqual(positions.toSorted((a, b) => a - b));
      }),
    );
  });

  it("lead forward and back to each other", async () => {
    await fc.assert(
      fc.property(withOne, ([pages, { path }]) => {
        const { previous, next } = neighborsOf(pages, path);
        if (next)
          expect(neighborsOf(pages, next.path).previous?.path).toBe(path);
        if (previous) {
          expect(neighborsOf(pages, previous.path).next?.path).toBe(path);
        }
        expect(previous === undefined).toBe(path === "section");
      }),
    );
  });

  it("are reached by a trail of the pages that lead to them", async () => {
    await fc.assert(
      fc.property(withOne, ([pages, { path }]) => {
        const trail = trailOf(pages, path);
        expect(trail.at(-1)?.path).toBe(path);
        expect(trail).toHaveLength(path.split("/").length);
        expect(new Set(trail)).toEqual(
          new Set(pages.filter((one) => leadsTo(one, path))),
        );
      }),
    );
  });
});
