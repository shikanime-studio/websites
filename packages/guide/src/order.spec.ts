import type { Placed } from "./order";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { besides, leadsTo, pagesBelow, readingOrder, trailOf } from "./order";

const name = fc.stringMatching(/^[a-z][a-z\d-]{0,8}$/);

const page = (path: string) =>
  fc.record({
    path: fc.constant(path),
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
  fc.tuple(fc.constant<Placed[]>(pages), fc.constantFrom(...pages)),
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
        const order = readingOrder(pages, "section");
        const { before, after } = besides(order, path);
        if (after) expect(besides(order, after.path).before?.path).toBe(path);
        if (before) expect(besides(order, before.path).after?.path).toBe(path);
        expect(before === undefined).toBe(path === "section");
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

/** Folders that all have a page, as the site asks for. */
const folders = fc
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
      fc.property(folders, (all) => {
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
      fc.property(folders, (all) => {
        const top = readingOrder(all).filter(
          ({ path }) => path !== "" && !path.includes("/"),
        );
        const positions = top.map(({ position }) => position);
        expect(positions).toEqual(positions.toSorted((a, b) => a - b));
      }),
    );
  });
});

describe("besides", () => {
  it("knows nothing around a page that there is not", async () => {
    await fc.assert(
      fc.property(folders, fc.string(), (all, path) => {
        fc.pre(all.every((page) => page.path !== path));
        expect(besides(all, path)).toEqual({});
      }),
    );
  });
});
