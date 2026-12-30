import {
  findAppHotkeyConflicts,
  matchesKeyboardEvent,
} from "@tanstack/react-hotkeys";
import { expect, it } from "vitest";
import { catalogs } from "../../i18n/messages";
import {
  ShortcutIds,
  ShortcutKinds,
  ShortcutNames,
  shortcuts,
  shortcutsOf,
} from "./shortcuts";

it("gives no keys two uses, on any computer", () => {
  expect(findAppHotkeyConflicts(shortcuts)).toEqual([]);
});

it("lists every shortcut once, each with a name of its own", () => {
  expect([...ShortcutIds].sort()).toEqual(Object.keys(shortcuts).sort());
  for (const words of Object.values(catalogs)) {
    const names = ShortcutIds.map((id) => words[ShortcutNames[id]]);
    expect(new Set(names).size).toBe(ShortcutIds.length);
  }
});

it("gives stars on a French keyboard, with Shift and without", () => {
  // What its row of digits types without Shift.
  const plain = [..."à&é\"'("];
  const chords = ["0", "1", "2", "3", "4", "5"] as const;
  const { stars0, stars1, stars2, stars3, stars4, stars5 } = shortcuts;
  const all = [stars0, stars1, stars2, stars3, stars4, stars5];
  expect(all.map(({ hotkey }) => hotkey)).toEqual(chords);
  chords.forEach((chord, wanted) => {
    plain.forEach((typed, digit) => {
      const code = `Digit${digit}`;
      const without = new KeyboardEvent("keydown", { key: typed, code });
      const withShift = new KeyboardEvent("keydown", {
        ...{ key: `${digit}`, code, shiftKey: true },
      });
      for (const event of [without, withShift]) {
        expect(matchesKeyboardEvent(event, chord)).toBe(wanted === digit);
      }
    });
  });
});

it("has each shortcut under one title of the settings", () => {
  const listed = ShortcutKinds.flatMap((kind) => shortcutsOf(kind));
  expect([...listed].sort()).toEqual([...ShortcutIds].sort());
});
