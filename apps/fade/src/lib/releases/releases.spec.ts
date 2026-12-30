// @vitest-environment node
import type { Graph } from "../edits/edit-graph";
import type { ReleasedPhoto } from "./releases";
import { Option } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { isSplit } from "../edits/edit-graph";
import {
  anyBatch,
  anyLink,
  anyOptions,
  anyPhotos,
  anyRelease,
} from "./release-fixture";
import {
  createRelease,
  differenceBetween,
  isSameBatch,
  openLinks,
  ReleaseFormat,
  releaseFrom,
  renameRelease,
  withExport,
  withLink,
} from "./releases";

const release = anyRelease.map(({ project, number, batch, stamp }) =>
  createRelease(project, number, batch, stamp),
);

/** The same picture, from steps that are called something else. */
const calledElse = (graph: Graph): Graph =>
  graph.map((step) =>
    isSplit(step)
      ? {
          ...{ ...step, id: `${step.id}-2`, name: `${step.name}!` },
          branches: step.branches.map(({ id, steps }) => ({
            ...{ id: `${id}-2`, steps: calledElse(steps) },
          })),
        }
      : { ...step, id: `${step.id}-2`, name: `${step.name}!` },
  );

const madeStronger = (photo: ReleasedPhoto): ReleasedPhoto => ({
  ...photo,
  graph: [
    ...photo.graph,
    {
      ...{ id: "new", name: "New", visible: true, opacity: 1 },
      ...{ mask: { kind: "all" }, modules: { light: { exposure: 3 } } },
    },
  ],
});

describe("releaseFrom", () => {
  it("reads what was stored, with what a newer Fade added", async () => {
    await fc.assert(
      fc.property(release, fc.jsonValue(), (made, more) => {
        const stored: unknown = structuredClone({ ...made, more });
        expect(releaseFrom(stored)).toEqual(Option.some({ ...made, more }));
      }),
    );
  });

  it("leaves alone what it can't read", async () => {
    await fc.assert(
      fc.property(
        release,
        fc.constantFrom(
          { format: ReleaseFormat + 1 },
          { number: 0 },
          { number: 1.5 },
          { photos: [] },
          { exports: [] },
        ),
        (made, broken) => {
          expect(Option.isNone(releaseFrom({ ...made, ...broken }))).toBe(true);
        },
      ),
    );
    await fc.assert(
      fc.property(fc.jsonValue(), (anything) => {
        expect(Option.isNone(releaseFrom(anything))).toBe(true);
      }),
    );
  });
});

describe("differenceBetween", () => {
  it("counts every photo once, and the same from the other side", async () => {
    await fc.assert(
      fc.property(anyPhotos, anyPhotos, (one, other) => {
        const there = differenceBetween({ photos: one }, { photos: other });
        const back = differenceBetween({ photos: other }, { photos: one });
        expect(back).toEqual({
          ...{ added: there.leftOut, leftOut: there.added },
          edited: there.edited,
        });
        expect(one.length + there.added).toBe(other.length + there.leftOut);
        const ids = new Set(one.map(({ id }) => id));
        const shared = other.filter(({ id }) => ids.has(id));
        expect(there.added).toBe(other.length - shared.length);
        expect(there.edited).toBeLessThanOrEqual(shared.length);
      }),
    );
  });

  it("counts the photos that look another way", async () => {
    await fc.assert(
      fc.property(anyPhotos, fc.nat({ max: 4 }), (photos, count) => {
        const edited = photos.map((photo, i) =>
          i < count ? madeStronger(photo) : photo,
        );
        expect(differenceBetween({ photos }, { photos: edited })).toEqual({
          ...{ added: 0, leftOut: 0 },
          edited: Math.min(count, photos.length),
        });
      }),
    );
  });
});

describe("isSameBatch", () => {
  it("goes by what the photos look like, in any order", async () => {
    await fc.assert(
      fc.property(anyPhotos, (photos) => {
        const again = photos
          .map(({ id, name, graph }) => ({
            ...{ id, name: `${name}!`, graph: calledElse(graph) },
          }))
          .reverse();
        expect(isSameBatch({ photos }, { photos: again })).toBe(true);
        const fewer = { photos: photos.slice(1) };
        expect(isSameBatch({ photos }, fewer)).toBe(false);
      }),
    );
  });
});

describe("withExport", () => {
  it("notes each way once, and changes nothing else", async () => {
    await fc.assert(
      fc.property(release, fc.array(anyOptions), (made, ways) => {
        const after = ways.reduce(withExport, made);
        const texts = after.exports.map((way) => JSON.stringify(way));
        expect(new Set(texts).size).toBe(texts.length);
        for (const way of ways) expect(after.exports).toContainEqual(way);
        expect({ ...after, exports: made.exports }).toEqual(made);
        expect(after.exports[0]).toEqual(made.exports[0]);
      }),
    );
  });
});

describe("withLink", () => {
  it("keeps each link once, as it was last, and can be read again", async () => {
    await fc.assert(
      fc.property(release, fc.array(anyLink), (made, sent) => {
        const after = sent.reduce(withLink, made);
        const last = new Map(sent.map((link) => [link.id, link]));
        const { links = [] } = after;
        expect(links).toHaveLength(last.size);
        for (const link of links) expect(link).toEqual(last.get(link.id));
        const { links: _, ...rest } = after;
        expect(rest).toEqual(made);
        expect(releaseFrom(structuredClone(after))).toEqual(Option.some(after));
      }),
    );
  });

  it("is not read with an address that is no page", async () => {
    await fc.assert(
      fc.property(release, anyLink, fc.webPath(), (made, link, path) => {
        const url = `javascript:${path}`;
        const stored = withLink(made, { ...link, url });
        expect(Option.isNone(releaseFrom(stored))).toBe(true);
      }),
    );
  });
});

describe("openLinks", () => {
  it("has those that did not end, the latest first", async () => {
    await fc.assert(
      fc.property(
        release,
        fc.array(anyLink),
        fc.nat(100),
        (made, sent, now) => {
          const all = sent.reduce(withLink, made).links ?? [];
          const open = openLinks({ links: all }, now);
          expect(open).toEqual(
            [...all].reverse().filter(({ expiresAt }) => expiresAt > now),
          );
        },
      ),
    );
  });

  it("has none for a release that was never sent", async () => {
    await fc.assert(
      fc.property(release, fc.nat(), (made, now) => {
        expect(openLinks(made, now)).toEqual([]);
      }),
    );
  });
});

describe("renameRelease", () => {
  it("takes a name without the space around it, or none", async () => {
    await fc.assert(
      fc.property(release, fc.string(), (made, name) => {
        const renamed = renameRelease(made, `  ${name} `);
        expect(renamed.name).toBe(name.trim() === "" ? null : name.trim());
        expect({ ...renamed, name: null }).toEqual(made);
      }),
    );
  });
});

describe("createRelease", () => {
  it("has what was exported, under its number", async () => {
    await fc.assert(
      fc.property(anyRelease, anyBatch, ({ stamp, number }, batch) => {
        expect(createRelease("p", number, batch, stamp)).toMatchObject({
          ...{ project: "p", number, name: null, photos: batch.photos },
          exports: [batch.options],
        });
      }),
    );
  });
});
