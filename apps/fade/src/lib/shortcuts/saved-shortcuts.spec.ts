import type { CustomHotkeys } from "@tanstack/react-hotkeys";
import * as fc from "fast-check";
import { afterEach, describe, expect, it } from "vitest";
import { hotkeys } from "./hotkeys.arbitrary";
import { readShortcuts, saveShortcuts } from "./saved-shortcuts";
import { isShortcutId, ShortcutIds } from "./shortcuts";

const Stored = "fade-keymaps";

afterEach(() => localStorage.clear());

const changed: fc.Arbitrary<CustomHotkeys> = fc
  .uniqueArray(fc.tuple(fc.constantFrom(...ShortcutIds), fc.option(hotkeys)), {
    selector: ([id]) => id,
  })
  .map((entries) => Object.fromEntries(entries));

/** Of a Fade that has more shortcuts than this one. */
const others = fc.dictionary(
  fc.string().filter((id) => !isShortcutId(id) && id !== "__proto__"),
  fc.jsonValue(),
  { minKeys: 1 },
);

/** As earlier builds stored it: one wrapped entry for each. */
const wrap = (entries: object) =>
  Object.fromEntries(
    Object.entries(entries).map(([command, key]) => [
      `s:${command}`,
      { versionKey: "1", data: { command, key } },
    ]),
  );

describe("the shortcuts that were changed", () => {
  it("are what was saved last, so that a reset lasts", async () => {
    await fc.assert(
      fc.property(changed, changed, (before, after) => {
        saveShortcuts(before);
        saveShortcuts(after);
        expect(readShortcuts()).toEqual(after);
      }),
    );
  });

  it("leave those of another Fade where they are", async () => {
    await fc.assert(
      fc.property(others, changed, (other, own) => {
        localStorage.setItem(Stored, JSON.stringify(other));
        saveShortcuts(own);
        expect(readShortcuts()).toEqual(own);
        expect(JSON.parse(localStorage.getItem(Stored)!)).toEqual({
          ...JSON.parse(JSON.stringify(other)),
          ...own,
        });
      }),
    );
  });

  it("are still read from how earlier builds stored them", async () => {
    await fc.assert(
      fc.property(changed, (own) => {
        localStorage.setItem(Stored, JSON.stringify(wrap(own)));
        expect(readShortcuts()).toEqual(own);
      }),
    );
  });

  it("lose only the one that can't be read", async () => {
    const unreadable = fc.oneof(
      fc.constantFrom("", "+K", "Ctl+K", "Mod+", " "),
      fc.integer(),
      fc.dictionary(fc.string(), fc.string()),
    );
    await fc.assert(
      fc.property(
        changed,
        fc.constantFrom(...ShortcutIds),
        unreadable,
        (own, id, broken) => {
          const stored = JSON.stringify({ ...own, [id]: broken });
          localStorage.setItem(Stored, stored);
          const { [id]: _, ...rest } = own;
          expect(readShortcuts()).toEqual(rest);
        },
      ),
    );
  });

  it("are none when nothing can be read", async () => {
    await fc.assert(
      fc.property(fc.string(), (stored) => {
        localStorage.setItem(Stored, stored);
        expect(readShortcuts()).toEqual({});
      }),
    );
  });
});
