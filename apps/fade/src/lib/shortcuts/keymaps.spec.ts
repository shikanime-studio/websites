import type { CustomHotkeys } from "@tanstack/react-hotkeys";
import { findAppHotkeyConflicts } from "@tanstack/react-hotkeys";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { hotkeys } from "./hotkeys.arbitrary";
import { changedBy, findKeymap, keymaps, keysWith } from "./keymaps";
import { OwnKeys, ShortcutIds, shortcutsWith } from "./shortcuts";

const choices = [undefined, ...keymaps];

/** Changed by hand, as the settings allow it: no keys have two uses. */
const changes: fc.Arbitrary<CustomHotkeys> = fc
  .uniqueArray(fc.tuple(fc.constantFrom(...ShortcutIds), fc.option(hotkeys)), {
    selector: ([id]) => id,
  })
  .map((entries) => Object.fromEntries(entries))
  .filter((changed) => {
    const asked = Object.entries(changed).map(([id, hotkey]) => [
      ...[id, { hotkey: hotkey ?? null }],
    ]);
    return findAppHotkeyConflicts(Object.fromEntries(asked)).length === 0;
  });

describe("a keymap", () => {
  it.each(keymaps)(
    "of $name has all its keys, each for one thing",
    (keymap) => {
      const keys = keysWith(keymap);
      expect(keys).toMatchObject(keymap.keys);
      expect(findAppHotkeyConflicts(shortcutsWith(keys))).toEqual([]);
    },
  );

  it.each(keymaps)("of $name says nothing that Fade has already", (keymap) => {
    for (const id of ShortcutIds) {
      expect(keymap.keys[id]).not.toBe(OwnKeys[id]);
    }
    expect(changedBy(keymap).length).toBeGreaterThan(0);
  });

  it("is found by its id, and nothing else is", () => {
    expect(new Set(keymaps.map(({ id }) => id)).size).toBe(keymaps.length);
    for (const keymap of keymaps) expect(findKeymap(keymap.id)).toBe(keymap);
    expect(findKeymap(undefined)).toBeUndefined();
  });
});

describe("the keys with a keymap on", () => {
  it("are Fade's own without one", () => {
    expect(keysWith(undefined)).toEqual(OwnKeys);
  });

  it("never have two uses, and leave what was changed by hand", async () => {
    await fc.assert(
      fc.property(fc.constantFrom(...choices), changes, (keymap, changed) => {
        const all = { ...keysWith(keymap, { changed }), ...changed };
        const used = Object.entries(all).map(([id, hotkey]) => [
          ...[id, { hotkey }],
        ]);
        expect(findAppHotkeyConflicts(Object.fromEntries(used))).toEqual([]);
      }),
    );
  });

  it("only go to nobody when something else has them", async () => {
    await fc.assert(
      fc.property(fc.constantFrom(...choices), changes, (keymap, changed) => {
        const wanted = { ...OwnKeys, ...keymap?.keys };
        const keys = keysWith(keymap, { changed });
        const all = { ...keys, ...changed };
        for (const id of ShortcutIds) {
          if (keys[id] !== null) {
            expect(keys[id]).toBe(wanted[id]);
            continue;
          }
          const without = { ...all, [id]: wanted[id] };
          const used = Object.entries(without).map(([id, hotkey]) => [
            ...[id, { hotkey }],
          ]);
          const met = findAppHotkeyConflicts(Object.fromEntries(used));
          expect(met.some(({ ids }) => ids.includes(id))).toBe(true);
        }
      }),
    );
  });
});
