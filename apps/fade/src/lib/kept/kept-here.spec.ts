import type { Preset } from "../presets/presets";
import type { KeptModule } from "./kept-file";
import type { Step } from "./kept-round";
import { Effect } from "effect";
import { make } from "effect/reactivity/AtomRegistry";
import * as fc from "fast-check";
import { beforeEach, describe, expect, it } from "vitest";
import { ownActionsAtom } from "../actions/own-actions";
import { liveModulesAtom, liveSwitch } from "../live/live-modules";
import { pluginsOffAtom } from "../plugins/off-atoms";
import { switchPluginAtom } from "../plugins/switch-atoms";
import { presetsAtom, presetSwitch } from "../presets/presets";
import { agreedAtom } from "./kept-agreed";
import { digestOf } from "./kept-files";
import { doStep, mineAtom } from "./kept-here";

beforeEach(() => localStorage.clear());

const ofPreset = (preset: Preset): KeptModule => ({
  ...{ format: 1, kind: "preset", key: presetSwitch(preset), preset },
});
const preset = (name: string): Preset => ({ id: "one", name, modules: {} });
const live = (source: string): KeptModule => ({
  ...{ format: 1, kind: "live", key: liveSwitch("note") },
  live: { source, declaration: { id: "note", label: "Note", needs: [] } },
});
const action: KeptModule = {
  ...{ format: 1, kind: "action", key: "action.sort" },
  action: {
    ...{ id: "sort", source: "code" },
    declaration: { id: "sort", label: "Sort" },
  },
};

const page = () => {
  const registry = make();
  registry.set(agreedAtom, { _tag: "person", person: "aiko" });
  const act = (step: Step) => Effect.runPromise(doStep(registry, step));
  /** As a round would say it, of what is here now. */
  const meet = async (_tag: "choose" | "take", module: KeptModule) => {
    const { key } = module;
    const mine = registry.get(mineAtom).find((one) => one.module.key === key);
    const over = mine && (await Effect.runPromise(digestOf(mine.module)));
    const digest = await Effect.runPromise(digestOf(module));
    return act({ _tag, key, module, digest, over });
  };
  return { registry, act, meet };
};

describe("what another device has", () => {
  it("is taken as it is, whatever its kind", async () => {
    await fc.assert(
      fc.asyncProperty(fc.string(), async (name) => {
        localStorage.clear();
        const { registry, meet } = page();
        const all = [ofPreset(preset(name)), live(name), action];
        for (const module of all) await meet("take", module);
        expect(registry.get(mineAtom).map(({ module }) => module)).toEqual(
          expect.arrayContaining(all),
        );
        expect(registry.get(agreedAtom).of).toHaveProperty([
          ...["aiko", liveSwitch("note")],
        ]);
      }),
      { numRuns: 20 },
    );
  });

  it("does not switch on what is off here", async () => {
    const { registry, meet } = page();
    await meet("take", live("1"));
    const id = liveSwitch("note");
    registry.set(switchPluginAtom, { id, isOn: false });
    await meet("take", live("2"));
    expect(registry.get(liveModulesAtom)[0]?.source).toBe("2");
    expect(registry.get(pluginsOffAtom)).toContain(id);
  });

  it("leaves alone what changed here in the meantime", async () => {
    const { registry, act } = page();
    registry.set(presetsAtom, { _tag: "take", preset: preset("Mine") });
    const module = ofPreset(preset("Theirs"));
    const { key } = module;
    await act({ _tag: "take", key, module, digest: "1", over: "older" });
    await act({ _tag: "delete", key, over: "older" });
    expect(registry.get(presetsAtom)).toEqual([preset("Mine")]);
  });

  it("is beside a preset that changed here too, as that has no page", async () => {
    const { registry, meet } = page();
    registry.set(presetsAtom, { _tag: "take", preset: preset("Mine") });
    expect(await meet("choose", ofPreset(preset("Theirs")))).toBeUndefined();
    const names = registry.get(presetsAtom).map(({ name }) => name);
    expect(names.sort()).toEqual(["Mine", "Theirs"]);
  });

  it("stays apart when that was asked while it was sent", async () => {
    const { registry, act, meet } = page();
    await meet("take", action);
    const { key } = action;
    registry.set(agreedAtom, { _tag: "apart", key });
    await act({ _tag: "agree", key, digest: "2" });
    expect(registry.get(agreedAtom).of).toEqual({
      aiko: { [key]: { digest: "2", since: "apart" } },
    });
    // And asked again, while Boites lost it.
    registry.set(agreedAtom, { _tag: "sync", key });
    await act({ _tag: "gone", key });
    expect(registry.get(agreedAtom).of).toEqual({ aiko: { [key]: {} } });
  });

  it("goes when it was deleted there, and is not sent back as deleted", async () => {
    const { registry, act, meet } = page();
    await meet("take", action);
    const over = await Effect.runPromise(digestOf(action));
    await act({ _tag: "delete", key: action.key, over });
    expect(registry.get(ownActionsAtom)).toEqual([]);
    expect(registry.get(agreedAtom).of).toEqual({ aiko: {} });
  });
});
