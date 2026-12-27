import type { Author, PhotoEdits, Stamp } from "../edits/edits";
import { Equal } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { latestRun } from "./assistant-runs";
import {
  createEdits,
  globalLayer,
  history,
  replaceDraft,
  showVersion,
} from "../edits/edits";

const claude: Author = { kind: "assistant", name: "Claude" };

function stamps(): Stamp {
  let count = 0;
  return { id: () => `id-${count++}`, now: () => count };
}

/** Who edited, one after the other. Each edit looks like no other. */
const turns = fc.array(fc.constantFrom("user", "claude"), { maxLength: 10 });

const editedBy = (names: readonly string[], stamp: Stamp): PhotoEdits =>
  names.reduce(
    (edits, name, index) =>
      replaceDraft(
        edits,
        [{ ...globalLayer, opacity: 1 / (index + 2) }],
        `Edit ${index}`,
        stamp,
        name === "claude" ? claude : undefined,
      ),
    createEdits(stamp),
  );

describe("latestRun", () => {
  it("goes back to just before the assistant's last edits in a row", async () => {
    await fc.assert(
      fc.property(turns, (names) => {
        const edits = editedBy(names, stamps());
        const run = latestRun(edits);
        const last = names.lastIndexOf("claude");
        if (last < 0) {
          expect(run).toBeNull();
          return;
        }
        const first = names.slice(0, last).lastIndexOf("user") + 1;
        expect(run?.later).toBe(names.length - 1 - last);
        // The oldest version is the original, before every edit.
        expect(run?.before).toBe(history(edits).at(-1 - first));
      }),
    );
  });

  it("has nothing left to undo once it was undone, whatever follows", async () => {
    await fc.assert(
      fc.property(turns, fc.boolean(), (names, goesOn) => {
        const stamp = stamps();
        const edits = editedBy(names, stamp);
        const run = latestRun(edits);
        fc.pre(run !== null);
        const undone = showVersion(edits, run!.before.id, stamp);
        expect(Equal.equals(undone.draft, run!.before.stack)).toBe(true);
        const after = goesOn
          ? { ...undone, draft: [{ ...globalLayer, visible: false }] }
          : undone;
        expect(latestRun(after)).toBeNull();
      }),
    );
  });
});
