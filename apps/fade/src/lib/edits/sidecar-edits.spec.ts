// @vitest-environment node
import type { Owner } from "./sidecar-edits";
import {
  changed,
  marksOfXmp,
  packetOfMarks,
  putInPacket,
  StarCounts,
} from "@shikanime-studio/images";
import { Result } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  commit,
  createEdits,
  GlobalLayerId,
  setParam,
  shownVersion,
  systemStamp,
} from "./edits";
import { sameHistory } from "./edits-merge";
import { writeNote } from "./marks";
import { editsInSidecar, EditsName, notesWith } from "./sidecar-edits";

const [ours, other] = ["ours", "other"] as const;
const owner = fc.record({
  project: fc.constantFrom(ours, other),
  fileName: fc.constantFrom("a.jpg", "a.arw", "__proto__"),
});
const step = fc.record({
  owner,
  exposure: fc.integer({ min: 1, max: 4 }),
  note: fc.string({ unit: "binary", maxLength: 12 }),
});

const edited = (exposure: number, note = "") => {
  const edits = setParam(
    createEdits(systemStamp),
    ...([GlobalLayerId, "light", "exposure", exposure] as const),
  );
  const saved = commit(edits, systemStamp);
  return note === ""
    ? saved
    : writeNote(saved, shownVersion(saved).id, note, systemStamp);
};
const read = (bytes: Uint8Array, of: Owner, here: readonly string[]) =>
  Result.getOrThrow(editsInSidecar(bytes, of, (id) => here.includes(id)));

describe("the edits beside a photo", () => {
  it("are kept for each project and file, with the stars beside them", async () => {
    await fc.assert(
      fc.asyncProperty(
        ...[fc.constantFrom(...StarCounts), fc.array(step, { maxLength: 6 })],
        async (stars, steps) => {
          let bytes: Uint8Array = Result.getOrThrow(packetOfMarks({ stars }));
          const last = new Map<string, ReturnType<typeof edited>[]>();
          for (const { owner, exposure, note } of steps) {
            const edits = edited(exposure, note);
            bytes = Result.getOrThrow(notesWith(bytes, owner, edits));
            const key = JSON.stringify([owner.project, owner.fileName]);
            last.set(key, [...(last.get(key) ?? []), edits]);
          }
          for (const [key, all] of last) {
            const [project, fileName] = JSON.parse(key) as [string, string];
            const { mine } = read(bytes, { project, fileName }, []);
            const versions = mine!.versions.map(({ id }) => id);
            // What came later is added, and takes nothing away.
            for (const {
              versions: [, second],
            } of all) {
              expect(versions).toContain(second!.id);
            }
          }
          const marks = marksOfXmp(new TextDecoder().decode(bytes));
          expect(marks).toEqual(Result.succeed({ stars }));
        },
      ),
      { numRuns: 40 },
    );
  });

  it("come along to a device that does not know their project", async () => {
    await fc.assert(
      fc.property(fc.integer({ min: 1, max: 4 }), (exposure) => {
        const edits = edited(exposure);
        const from = { project: other, fileName: "a.jpg" };
        const to = { project: ours, fileName: "a.jpg" };
        const bytes = Result.getOrThrow(notesWith(null, from, edits));
        const { mine, fromElsewhere } = read(bytes, to, [ours]);
        expect(mine).toBeNull();
        expect(sameHistory(fromElsewhere!, edits)).toBe(true);
        // Two projects of one device keep a look each.
        expect(read(bytes, to, [ours, other]).fromElsewhere).toBeNull();
      }),
    );
  });

  it("are not written over when a newer Fade wrote them, or nobody can read them", () => {
    const of = { project: ours, fileName: "a.jpg" };
    for (const [text, tag] of [
      ['{"ours":{"a.jpg":{"format":99}}}', "EditsTooNew"],
      ['{"ours":{"a.jpg":7}}', "EditsUnreadable"],
      ["notes", "EditsUnreadable"],
    ] as const) {
      const empty = Result.getOrThrow(packetOfMarks({}));
      const change = Result.getOrThrow(putInPacket(empty, EditsName, text));
      const outcome = notesWith(changed(empty, change!), of, edited(1));
      expect(Result.isFailure(outcome) && outcome.failure._tag).toBe(tag);
    }
  });
});
