import type { Preset } from "../presets/presets";
import { make as makeRegistry } from "effect/reactivity/AtomRegistry";
import * as fc from "fast-check";
import { beforeEach, describe, expect, it } from "vitest";
import { stoppedModulesAtom } from "../market/market-atoms";
import { presetsAtom, presetSwitch } from "../presets/presets";
import { readSettings, settingsAtom } from "../settings";
import {
  offAtFirst,
  pluginsOffAtom,
  stoppedHereAtom,
  switchedOffAtom,
} from "./off-atoms";
import { switchPluginAtom } from "./switch-atoms";

beforeEach(() => localStorage.clear());

const added: fc.Arbitrary<Preset> = fc.record({
  ...{ id: fc.uuid(), name: fc.string(), modules: fc.constant({}) },
  origin: fc.oneof(fc.uuid(), fc.constantFrom("teal", "noir")),
});

interface Turn {
  readonly at: number;
  readonly isOn: boolean;
}
const turns: fc.Arbitrary<readonly Turn[]> = fc.array(
  fc.record({ at: fc.nat({ max: 9 }), isOn: fc.boolean() }),
);

describe("what is off", () => {
  it("has what is off at first until it is switched on, also after a reload", async () => {
    const ids = fc.constantFrom(...offAtFirst, "crop", "grain");
    await fc.assert(
      fc.property(fc.array(fc.tuple(ids, fc.boolean())), (turns) => {
        localStorage.clear();
        const registry = makeRegistry();
        const off = new Set(offAtFirst);
        for (const [id, isOn] of turns) {
          registry.set(switchPluginAtom, { id, isOn });
          if (isOn) off.delete(id);
          else off.add(id);
          expect(new Set(registry.get(switchedOffAtom))).toEqual(off);
        }
        registry.dispose();
        const next = makeRegistry({
          initialValues: [[settingsAtom, readSettings()]],
        });
        expect(new Set(next.get(switchedOffAtom))).toEqual(off);
        next.dispose();
      }),
    );
  });

  it("is what someone switched off, and what an admin stopped until then", async () => {
    const cases = fc
      .uniqueArray(added, { selector: ({ id }) => id, minLength: 1 })
      .chain((presets) =>
        fc.record({
          presets: fc.constant(presets),
          stopped: fc.subarray(presets),
        }),
      );
    await fc.assert(
      fc.property(cases, turns, ({ presets, stopped }, turns) => {
        localStorage.clear();
        const reasons = new Map(
          stopped.map(({ origin = "" }) => [origin, "No"]),
        );
        const registry = makeRegistry({
          initialValues: [[stoppedModulesAtom, reasons]],
        });
        for (const { name, modules, origin = "" } of presets) {
          const preset = { id: origin, name, modules };
          registry.set(presetsAtom, { _tag: "install", preset });
        }
        const here = registry.get(presetsAtom);
        const off = new Set(offAtFirst);
        for (const { at, isOn } of turns) {
          const id = presetSwitch(here[at % here.length]!);
          registry.set(switchPluginAtom, { id, isOn });
          if (isOn) off.delete(id);
          else off.add(id);
        }
        // Those in the code of Fade have no such id, and nobody stops them.
        const isStopped = ({ origin = "" }: Preset) =>
          reasons.has(origin) && origin.includes("-");
        const stoppedHere = here.filter(isStopped).map(presetSwitch);
        expect(Object.keys(registry.get(stoppedHereAtom)).sort()).toEqual(
          [...stoppedHere].sort(),
        );
        expect(new Set(registry.get(pluginsOffAtom))).toEqual(
          new Set([...off, ...stoppedHere]),
        );
        // What an admin gives back is as it was here before.
        expect(new Set(registry.get(switchedOffAtom))).toEqual(off);
        registry.dispose();
      }),
    );
  });
});
