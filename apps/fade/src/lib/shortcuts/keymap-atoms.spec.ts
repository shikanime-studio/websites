import { make as makeRegistry } from "effect/reactivity/AtomRegistry";
import * as fc from "fast-check";
import { beforeEach, expect, it } from "vitest";
import { offAtFirst, pluginsOffAtom } from "../plugins/off-atoms";
import { switchPluginAtom } from "../plugins/switch-atoms";
import { readSettings } from "../settings";
import { keymapAtom, keymapsOffAtom, shortcutsAtom } from "./keymap-atoms";
import { findKeymap, keymaps, keysWith } from "./keymaps";
import { ShortcutIds } from "./shortcuts";

beforeEach(() => localStorage.clear());

const turns = fc.array(
  fc.record({ keymap: fc.constantFrom(...keymaps), isOn: fc.boolean() }),
);

it("has the one that was switched on last, until that is off", async () => {
  await fc.assert(
    fc.property(turns, (turns) => {
      const registry = makeRegistry();
      registry.set(keymapAtom, undefined);
      let on: string | undefined;
      for (const { keymap, isOn } of turns) {
        registry.set(switchPluginAtom, { id: keymap.id, isOn });
        if (isOn) on = keymap.id;
        else if (on === keymap.id) on = undefined;
        expect(registry.get(keymapAtom)).toBe(findKeymap(on));
        expect(registry.get(keymapsOffAtom)).toEqual(
          keymaps.map(({ id }) => id).filter((id) => id !== on),
        );
        const now = registry.get(shortcutsAtom);
        const keys = keysWith(findKeymap(on));
        for (const id of ShortcutIds) expect(now[id].hotkey).toBe(keys[id]);
      }
      // It is there after a reload, and photos are drawn as before.
      expect(readSettings().keymap).toBe(on);
      expect(registry.get(pluginsOffAtom)).toEqual(offAtFirst);
      registry.dispose();
    }),
  );
});
