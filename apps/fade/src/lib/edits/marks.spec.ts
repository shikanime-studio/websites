import type { Stamp } from "./edits";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  commit,
  createEdits,
  GlobalLayerId,
  history,
  setParam,
  showVersion,
} from "./edits";
import {
  isPinned,
  noteOn,
  pinnedVersions,
  pinVersion,
  titleOn,
  writeNote,
  writeTitle,
} from "./marks";

function stamps(): Stamp {
  let count = 0;
  return { id: () => `id-${count++}`, now: () => count };
}

/** Edits with some versions in some forks, and a draft that is not saved. */
const edited = fc
  .array(
    fc.record({ value: fc.integer({ min: 1, max: 4 }), from: fc.nat(9) }),
    {
      maxLength: 6,
    },
  )
  .map((all) => {
    const stamp = stamps();
    const expose = (edits: ReturnType<typeof createEdits>, value: number) =>
      setParam(edits, GlobalLayerId, "light", "exposure", value);
    const edits = all.reduce((before, { value, from }) => {
      const { id } = before.versions[from % before.versions.length]!;
      return commit(expose(showVersion(before, id, stamp), value), stamp);
    }, createEdits(stamp));
    return { edits: expose(edits, 0.5), stamp };
  });

const marks = fc.array(
  fc.record({
    pick: fc.nat(9),
    state: fc.constantFrom("pinned" as const, "unpinned" as const),
    text: fc.string(),
    title: fc.string(),
  }),
  { maxLength: 8 },
);

describe("pinVersion, writeNote and writeTitle", () => {
  it("say it of that version alone, and change none", async () => {
    await fc.assert(
      fc.property(edited, marks, ({ edits, stamp }, all) => {
        const said = new Map<
          string,
          { pinned: boolean; note: string; title: string }
        >();
        let after = edits;
        for (const { pick, state, text, title } of all) {
          const { id } = edits.versions[pick % edits.versions.length]!;
          after = pinVersion(after, id, state, stamp);
          after = writeNote(after, id, text, stamp);
          after = writeTitle(after, id, title, stamp);
          said.set(id, {
            ...{ pinned: state === "pinned", note: text },
            title: title.trim(),
          });
          // Saying it again adds nothing to save.
          expect(pinVersion(after, id, state, stamp)).toBe(after);
          expect(writeNote(after, id, text, stamp)).toBe(after);
          expect(writeTitle(after, id, title, stamp)).toBe(after);
        }
        for (const { id } of edits.versions) {
          const { pinned, note, title } = said.get(id) ?? {
            ...{ pinned: false, note: "", title: "" },
          };
          expect(isPinned(after, id)).toBe(pinned);
          expect(noteOn(after, id)).toBe(note);
          expect(titleOn(after, id)).toBe(title);
        }
        const { pins: _, notes: __, titles: ___, ...others } = after;
        expect(others).toEqual(edits);
      }),
    );
  });
});

describe("pinnedVersions", () => {
  it("are all that are pinned, of any fork, newest first", async () => {
    await fc.assert(
      fc.property(edited, marks, ({ edits, stamp }, all) => {
        const after = all.reduce((before, { pick, state }) => {
          const { id } = edits.versions[pick % edits.versions.length]!;
          return pinVersion(before, id, state, stamp);
        }, edits);
        const pinned = pinnedVersions(after);
        expect(new Set(pinned)).toEqual(
          new Set(after.versions.filter(({ id }) => isPinned(after, id))),
        );
        const times = pinned.map(({ createdAt }) => createdAt);
        expect(times).toEqual([...times].sort((a, b) => b - a));
        // The order of the list below them.
        const line = history(after).filter(({ id }) => isPinned(after, id));
        expect(pinned.filter((version) => line.includes(version))).toEqual(
          line,
        );
      }),
    );
  });
});
