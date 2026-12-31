import type { Panel } from "../workspace/panel-atoms";
import { crop, toRenderPlugin } from "@shikanime-studio/images";
import { anyAddedEffect } from "@shikanime-studio/images/testings/added-effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { make as makeRegistry } from "effect/reactivity/AtomRegistry";
import * as fc from "fast-check";
import { Wrench } from "lucide-react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PeoplePluginId } from "../people/people";
import { ownPanelsAtom } from "../workspace/panel-atoms";
import {
  comparePlaces,
  edit,
  exporting,
  library,
  ownPlacesAtom,
} from "../workspace/places";
import {
  addedAtom,
  hasPeopleAtom,
  panelsAtom,
  peopleFinderAtom,
  placesAtom,
  pluginIdsAtom,
  pluginsAtom,
} from "./plugin-atoms";
import { plugins } from "./plugins";
import { leftOutOf, switchPluginAtom } from "./switch-atoms";

afterEach(() => localStorage.clear());

const ids = plugins.map(({ id }) => id);
const turn = fc.record({ id: fc.constantFrom(...ids), isOn: fc.boolean() });

/** The rest of what is on after these, in the order that Fade runs them. */
const after = (turns: ReadonlyArray<{ id: string; isOn: boolean }>) => {
  const isOn = new Map(turns.map((one) => [one.id, one.isOn]));
  return ids.filter((id) => isOn.get(id) ?? true);
};

describe("pluginsAtom", () => {
  it("has those that are on once they run, whatever was switched before", async () => {
    await fc.assert(
      fc.asyncProperty(fc.array(turn), fc.boolean(), async (turns, isSlow) => {
        localStorage.clear();
        const registry = makeRegistry();
        registry.set(switchPluginAtom, { id: crop.id, isOn: true });
        const stop = registry.mount(pluginsAtom);
        expect(registry.get(pluginIdsAtom)).toEqual(ids);
        for (const one of turns) {
          registry.set(switchPluginAtom, one);
          if (isSlow) await Promise.resolve();
        }
        await expect
          .poll(() => registry.get(pluginIdsAtom), { interval: 1 })
          .toEqual(after(turns));
        // From the plugins that run, and not only from the setting.
        await expect
          .poll(
            () =>
              AsyncResult.getOrElse(
                registry.get(addedAtom),
                () => null,
              )?.effects.map(({ id }) => id),
            { interval: 1 },
          )
          .toEqual(after(turns));
        stop();
        registry.dispose();
      }),
      { numRuns: 40 },
    );
  });
});

describe("panelsAtom", () => {
  const panel = (id: string): Panel => ({
    ...{ id, title: "panel.tools", icon: Wrench, side: "left" },
    ...{
      places: ["edit"],
      order: 0,
      stretch: 0,
      width: 80,
      height: 80,
      startsIn: "any",
    },
    Show: () => null,
  });

  it("has those that are there at once, and still once they run", async () => {
    const lists = fc.array(fc.uniqueArray(fc.constantFrom("a", "b", "c")));
    await fc.assert(
      fc.asyncProperty(lists, async (all) => {
        const registry = makeRegistry();
        const stop = registry.mount(panelsAtom);
        const shown = () => registry.get(panelsAtom).map(({ id }) => id);
        for (const ids of all) {
          registry.set(ownPanelsAtom, ids.sort().map(panel));
          expect(shown()).toEqual(ids);
        }
        const last = all.at(-1) ?? [];
        await expect
          .poll(
            () =>
              AsyncResult.getOrElse(
                registry.get(addedAtom),
                () => null,
              )?.panels.map(({ id }) => id),
            { interval: 1 },
          )
          .toEqual(last);
        expect(shown()).toEqual(last);
        stop();
        registry.dispose();
      }),
      { numRuns: 40 },
    );
  });
});

describe("placesAtom", () => {
  it("has the places that are added next to those of Fade", async () => {
    const orders = fc.uniqueArray(fc.integer({ max: 100, min: -100 }));
    await fc.assert(
      fc.asyncProperty(orders, async (all) => {
        const added = all.map((order) => ({
          ...{ ...edit, id: `added${order}`, order },
        }));
        const registry = makeRegistry();
        const stop = registry.mount(placesAtom);
        expect(registry.get(placesAtom)).toEqual([library, edit, exporting]);
        registry.set(ownPlacesAtom, [edit, ...added, exporting, library]);
        const wanted = [library, edit, exporting, ...added].sort(comparePlaces);
        expect(registry.get(placesAtom)).toEqual(wanted);
        await expect
          .poll(
            () =>
              AsyncResult.getOrElse(registry.get(addedAtom), () => null)
                ?.places,
            { interval: 1 },
          )
          .toEqual(wanted);
        expect(registry.get(placesAtom)).toEqual(wanted);
        stop();
        registry.dispose();
      }),
      { numRuns: 40 },
    );
  });
});

describe("peopleFinderAtom", () => {
  it("is there while its plugin is on, and starts no worker by itself", async () => {
    const spawned = vi.fn();
    vi.stubGlobal("Worker", spawned);
    await fc.assert(
      fc.asyncProperty(
        fc.array(fc.boolean(), { maxLength: 5 }),
        async (turns) => {
          localStorage.clear();
          const registry = makeRegistry();
          const stop = registry.mount(peopleFinderAtom);
          for (const isOn of [true, ...turns]) {
            registry.set(switchPluginAtom, { id: PeoplePluginId, isOn });
            expect(registry.get(hasPeopleAtom)).toBe(isOn);
            await expect
              .poll(() => registry.get(peopleFinderAtom) !== null, {
                interval: 1,
              })
              .toBe(isOn);
          }
          stop();
          registry.dispose();
        },
      ),
      { numRuns: 20 },
    );
    expect(spawned).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });
});

describe("leftOutOf", () => {
  it("names what the edits change with, and only when it is not drawn", async () => {
    const used = fc.array(
      fc.dictionary(
        fc.constantFrom(...ids, "future"),
        // Where every slider starts, or somewhere else.
        fc.boolean(),
      ),
    );
    await fc.assert(
      fc.property(used, fc.subarray(ids), (overlays, on) => {
        const settings = overlays.map((modules) =>
          Object.fromEntries(
            Object.entries(modules).map(([id, isMoved]) => {
              const params = plugins.find((one) => one.id === id)?.params ?? {};
              const [name, spec] = Object.entries(params)[0] ?? ["x", null];
              const { default: usual = 0, max = 1, min = 0 } = spec ?? {};
              const moved = usual === max ? min : max;
              return [id, { [name]: isMoved ? moved : usual }];
            }),
          ),
        );
        const { off, unknown } = leftOutOf(settings, on);
        expect(off.map(({ id }) => id)).toEqual(
          ids.filter(
            (id) => !on.includes(id) && overlays.some((one) => one[id]),
          ),
        );
        expect(unknown).toEqual(
          overlays.some((one) => "future" in one) ? ["future"] : [],
        );
      }),
    );
  });

  it("knows the effects that people added like those of Fade", async () => {
    await fc.assert(
      fc.property(anyAddedEffect, fc.boolean(), (effect, isOn) => {
        const plugin = toRenderPlugin(effect);
        fc.pre(!ids.includes(plugin.id));
        const [name, { default: usual, min, max }] = Object.entries(
          plugin.params,
        )[0]!;
        const used = [{ [plugin.id]: { [name]: usual === max ? min : max } }];
        const on = isOn ? [...ids, plugin.id] : ids;
        const { off, unknown } = leftOutOf(used, on, false, [plugin]);
        expect(off).toEqual(isOn ? [] : [plugin]);
        expect(unknown).toEqual([]);
        // Without it, its settings are of an effect that is not there.
        expect(leftOutOf(used, on).unknown).toEqual([plugin.id]);
      }),
    );
  });
});
