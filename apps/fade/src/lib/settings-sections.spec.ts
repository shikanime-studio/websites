import type { SettingsSection } from "./settings-sections";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { make } from "effect/reactivity/Atom";
import { make as makeRegistry } from "effect/reactivity/AtomRegistry";
import * as fc from "fast-check";
import { Blocks } from "lucide-react";
import { describe, expect, it } from "vitest";
import { addedAtom, settingsSectionsAtom } from "./plugins/plugin-atoms";
import { ownSettingsSectionsAtom } from "./settings-sections";

const isNeededAtom = make(true);

const sections = fc.uniqueArray(
  fc.nat(100).map((order): SettingsSection => ({
    ...{ id: `section${String(order)}`, title: "plugins", order },
    ...{ icon: Blocks },
    opens: { render: () => null },
  })),
  { selector: ({ order }) => order, maxLength: 8 },
);

describe("settingsSectionsAtom", () => {
  it("has every section once, in order, at once and once they run", async () => {
    await fc.assert(
      fc.asyncProperty(sections, async (all) => {
        const registry = makeRegistry();
        const stop = registry.mount(settingsSectionsAtom);
        registry.set(ownSettingsSectionsAtom, all);
        const expected = [...all].sort((a, b) => a.order - b.order);
        expect(registry.get(settingsSectionsAtom)).toEqual(expected);
        await expect
          .poll(
            () =>
              AsyncResult.getOrElse(registry.get(addedAtom), () => null)
                ?.settingsSections,
            { interval: 1 },
          )
          .toEqual(expected);
        expect(registry.get(settingsSectionsAtom)).toEqual(expected);
        stop();
        registry.dispose();
      }),
      { numRuns: 30 },
    );
  });

  it("has those of a module for as long as that is on", async () => {
    await fc.assert(
      fc.property(sections, fc.array(fc.boolean()), (all, turns) => {
        const registry = makeRegistry();
        const stop = registry.mount(settingsSectionsAtom);
        const [first, ...others] = [...all].sort((a, b) => a.order - b.order);
        if (!first) return;
        const own = { ...first, isNeeded: isNeededAtom };
        registry.set(ownSettingsSectionsAtom, [own, ...others]);
        for (const isOn of turns) {
          registry.set(isNeededAtom, isOn);
          expect(registry.get(settingsSectionsAtom)).toEqual(
            isOn ? [own, ...others] : others,
          );
        }
        stop();
        registry.dispose();
      }),
    );
  });
});
