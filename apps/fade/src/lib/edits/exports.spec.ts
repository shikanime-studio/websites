import type { PhotoEdits, Stamp } from "./edits";
import { Equal } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { drawnGraph } from "./edit-graph";
import {
  commit,
  createEdits,
  forkFrom,
  GlobalLayerId,
  setParam,
  shownVersion,
  showVersion,
} from "./edits";
import { exportOf, noteExport } from "./exports";
import { exportedAt } from "./marks";

function stamps(): Stamp {
  let count = 0;
  return { id: () => `id-${count++}`, now: () => count++ };
}

const expose = (edits: PhotoEdits, value: number, stamp: Stamp) =>
  commit(setParam(edits, GlobalLayerId, "light", "exposure", value), stamp);

const value = fc.integer({ min: 1, max: 4 });
const turns = fc.array(fc.record({ value, from: fc.nat(9) }), { maxLength: 6 });

/** Edits with some versions, of which several look the same, in some forks. */
const edited = turns.map((all) => {
  const stamp = stamps();
  const edits = all.reduce((before, { value, from }) => {
    const { id } = before.versions[from % before.versions.length]!;
    return expose(showVersion(before, id, stamp), value, stamp);
  }, createEdits(stamp));
  return { edits, stamp };
});

/** Exports what is on screen, as it is at that moment. */
const exportShown = (edits: PhotoEdits, stamp: Stamp) => {
  const at = stamp.now();
  return { at, after: noteExport(edits, edits.draft, at) };
};

describe("noteExport", () => {
  it("marks the version on screen, and no other", async () => {
    await fc.assert(
      fc.property(edited, fc.nat(9), ({ edits, stamp }, pick) => {
        const { id } = edits.versions[pick % edits.versions.length]!;
        const shown = showVersion(edits, id, stamp);
        const { at, after } = exportShown(shown, stamp);
        for (const version of after.versions) {
          expect(exportedAt(after, version.id)).toBe(
            version.id === id ? at : undefined,
          );
        }
        const { exports: _, ...others } = after;
        expect(others).toEqual(shown);
      }),
    );
  });

  it("marks what was drawn, also when another version shows by then", async () => {
    await fc.assert(
      fc.property(edited, value, ({ edits, stamp }, next) => {
        const drawn = edits.draft;
        const at = stamp.now();
        const after = noteExport(expose(edits, next, stamp), drawn, at);
        const marked = after.versions.filter(
          ({ id }) => exportedAt(after, id) !== undefined,
        );
        expect(marked).toHaveLength(1);
        expect(
          Equal.equals(drawnGraph(marked[0]!.stack), drawnGraph(drawn)),
        ).toBe(true);
      }),
    );
  });

  it("leaves edits alone that never looked like that", async () => {
    await fc.assert(
      fc.property(edited, ({ edits, stamp }) => {
        const { draft } = expose(edits, 0.5, stamp);
        expect(noteExport(edits, draft, stamp.now())).toBe(edits);
      }),
    );
  });
});

describe("exportOf", () => {
  it("is of today until the photo looks another way, and again once it looks the same", async () => {
    await fc.assert(
      fc.property(edited, fc.array(value), ({ edits, stamp }, later) => {
        const { at, after } = exportShown(edits, stamp);
        const version = shownVersion(after);
        expect(exportOf(after, version)).toEqual({ at, state: "current" });
        let now = after;
        for (const next of later) {
          now = expose(now, next, stamp);
          const isSame = Equal.equals(
            drawnGraph(now.draft),
            drawnGraph(version.stack),
          );
          expect(exportOf(now, version)).toEqual({
            at,
            state: isSame ? "current" : "changed",
          });
        }
      }),
    );
  });

  it("does not hold a fork against the line that it left", async () => {
    await fc.assert(
      fc.property(edited, ({ edits, stamp }) => {
        const { after } = exportShown(edits, stamp);
        const version = shownVersion(after);
        const forked = expose(forkFrom(after, version.id, stamp), 0.5, stamp);
        expect(exportOf(forked, version)?.state).toBe("changed");
        const back = { ...forked, fork: after.fork };
        expect(exportOf(back, version)?.state).toBe("current");
      }),
    );
  });

  it("is nothing for a version that was never exported", async () => {
    await fc.assert(
      fc.property(edited, ({ edits }) => {
        for (const version of edits.versions) {
          expect(exportOf(edits, version)).toBeNull();
        }
      }),
    );
  });
});
