import type { PhotoEdits, Stamp } from "./edits";
import { Schema } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  commit,
  createEdits,
  GlobalLayerId,
  history,
  PhotoEditsSchema,
  setParam,
  showVersion,
} from "./edits";
import { keepLook } from "./kept-looks";
import { exportedAt, isPinned, noteOn, writeNote } from "./marks";

function stamps(): Stamp {
  let count = 0;
  return { id: () => `id-${count++}`, now: () => count++ };
}

const expose = (edits: PhotoEdits, value: number) =>
  setParam(edits, GlobalLayerId, "light", "exposure", value);

const value = fc.integer({ min: 1, max: 4 });
const turns = fc.array(fc.record({ value, from: fc.nat(9) }), { maxLength: 6 });

/** Edits with some versions in some forks, and a draft that is not saved. */
const edited = turns.map((all) => {
  const stamp = stamps();
  const edits = all.reduce((before, { value, from }) => {
    const { id } = before.versions[from % before.versions.length]!;
    return commit(expose(showVersion(before, id, stamp), value), stamp);
  }, createEdits(stamp));
  return { edits: expose(edits, 0.5), stamp };
});

const look = fc.record({
  graph: value.map((value) => expose(createEdits(stamps()), value).draft),
  label: fc.string({ minLength: 1 }),
  note: fc.string(),
  exportedAt: fc.nat(),
});

describe("keepLook", () => {
  it("pins one version that looks so, and leaves the screen as it is", async () => {
    await fc.assert(
      fc.property(edited, look, ({ edits, stamp }, kept) => {
        const after = keepLook(edits, kept, stamp);
        expect(Schema.is(PhotoEditsSchema)(after)).toBe(true);
        const { fork, shown, draft } = edits;
        expect(after).toMatchObject({ fork, draft });
        expect(after.shown).toBe(shown);
        expect(history(after)).toEqual(history(edits));
        const pinned = after.versions.filter(({ id }) => isPinned(after, id));
        expect(pinned).toHaveLength(1);
        const [{ id, stack }] = pinned as [(typeof pinned)[0]];
        expect(stack).toEqual(kept.graph);
        expect(noteOn(after, id)).toBe(kept.note);
        expect(exportedAt(after, id)).toBe(kept.exportedAt);
        // One more only when no other looked so, and none is gone.
        const known = edits.versions.some((one) => one.id === id);
        expect(after.versions).toHaveLength(
          edits.versions.length + (known ? 0 : 1),
        );
        expect(after.versions).toEqual(
          expect.arrayContaining([...edits.versions]),
        );
      }),
    );
  });

  it("does nothing more the second time", async () => {
    await fc.assert(
      fc.property(edited, look, ({ edits, stamp }, kept) => {
        const once = keepLook(edits, kept, stamp);
        expect(keepLook(once, kept, stamp)).toEqual(once);
      }),
    );
  });

  it("keeps what someone wrote on the version", async () => {
    await fc.assert(
      fc.property(edited, look, fc.string(), ({ edits, stamp }, kept, own) => {
        const once = keepLook(edits, { ...kept, note: "" }, stamp);
        const { id } = once.versions.find(({ id }) => isPinned(once, id))!;
        const after = keepLook(writeNote(once, id, own, stamp), kept, stamp);
        expect(noteOn(after, id)).toContain(own);
        expect(noteOn(after, id)).toContain(kept.note);
      }),
    );
  });
});
