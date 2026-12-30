import type { Settings } from "../settings";
import type { LayoutAction } from "./layout-atoms";
import type { Panel } from "./panel-atoms";
import { make as makeRegistry } from "effect/reactivity/AtomRegistry";
import * as fc from "fast-check";
import { Wrench } from "lucide-react";
import { afterEach, describe, expect, it } from "vitest";
import { readSettings, settingsAtom } from "../settings";
import { complete, frontOf, panelsIn, previewPart, spaceOf } from "./grid";
import { spots } from "./grid.arbitrary";
import { holderOf, layoutAtom, savedLayoutsAtom } from "./layout-atoms";
import { ownPanelsAtom } from "./panel-atoms";
import { isIn } from "./panels";
import { edit, library, ownPlacesAtom } from "./places";
import { frameToolAtom } from "./workspace-atoms";

afterEach(() => localStorage.clear());

/** One that a plugin adds, besides those of Fade. */
const places = [library, edit, { ...edit, id: "added", order: 30 }];
const Places = places.map((one) => one.id);

const base: Omit<Panel, "id" | "places"> = {
  title: "panel.tools",
  icon: Wrench,
  ...{ side: "right", order: 0, stretch: 0, width: 200, height: 100 },
  startsIn: "any",
  Show: () => null,
};
const frame: Panel = {
  ...base,
  id: "frame",
  within: "tools",
  places: ["edit"],
};
const all: readonly Panel[] = [
  { ...base, id: "tools", places: Places },
  frame,
  { ...base, id: "versions", side: "left", places: ["edit", "added"] },
];

const started = () => {
  const registry = makeRegistry();
  registry.set(settingsAtom, {});
  registry.set(ownPlacesAtom, places);
  registry.set(ownPanelsAtom, all);
  return registry;
};
type Fade = ReturnType<typeof started>;
const gridIn = (fade: Fade, at: string) => fade.get(layoutAtom)[at]!;
const layoutsIn = (fade: Fade, at: string) => fade.get(savedLayoutsAtom)[at]!;
const elsewhere = (fade: Fade, at: string) =>
  Places.filter((one) => one !== at).map((one) => gridIn(fade, one));

const place = fc.constantFrom(...Places);
const id = fc.constantFrom(...all.map((panel) => panel.id));
const moved = fc.uniqueArray(id, { minLength: 1 });
/** Next to the panels that there are. */
const spot = fc
  .tuple(spots, id)
  .map(([one, panel]) => (one._tag !== "along" ? { ...one, panel } : one));
const action: fc.Arbitrary<LayoutAction> = fc.oneof(
  fc.record({
    ...{ _tag: fc.constant("fold"), place },
    ...{ ids: fc.array(id), isFolded: fc.boolean() },
  }),
  fc.record({ _tag: fc.constant("reveal"), place, id }),
  fc.record({ _tag: fc.constant("move"), place, ids: moved, spot }),
  fc.record({ _tag: fc.constant("putBack"), place, id }),
  fc.record({ _tag: fc.constant("reset"), place }),
);
const actions = fc.array(action, { maxLength: 8 });

describe("layoutAtom", () => {
  it("changes one place and leaves the others", async () => {
    await fc.assert(
      fc.property(actions, action, (before, last) => {
        const registry = started();
        for (const one of before) registry.set(layoutAtom, one);
        const kept = elsewhere(registry, last.place);
        registry.set(layoutAtom, last);
        expect(elsewhere(registry, last.place)).toEqual(kept);
      }),
    );
  });

  it("never loses a panel, and a reset is to how it started", async () => {
    await fc.assert(
      fc.property(actions, place, (before, at) => {
        const registry = started();
        const start = gridIn(registry, at);
        const here = all.filter((one) => isIn(one, at));
        expect(start).toEqual(complete(previewPart, here));
        for (const one of before) registry.set(layoutAtom, one);
        const grid = gridIn(registry, at);
        for (const panel of here)
          expect(panelsIn(grid)).toContain(holderOf(grid, panel));
        registry.set(layoutAtom, { _tag: "reset", place: at });
        expect(gridIn(registry, at)).toEqual(start);
      }),
    );
  });

  it("starts from what an earlier Fade stored for both places", async () => {
    const docks = fc.record({
      ...{ left: fc.array(id), right: fc.array(id), bottom: fc.array(id) },
    });
    const switches = fc.dictionary(id, fc.boolean());
    await fc.assert(
      fc.property(docks, switches, place, (arrangement, panels, at) => {
        const registry = started();
        registry.set(settingsAtom, { panels, arrangement });
        const grid = gridIn(registry, at);
        for (const one of all.filter((one) => isIn(one, at))) {
          const space = spaceOf(grid, one.id);
          const isShown = panels[one.id];
          if (space && isShown !== undefined)
            expect(space.isFolded).toBe(!isShown);
        }
      }),
    );
  });

  it("shows what is looked for, wherever it is", async () => {
    await fc.assert(
      fc.property(actions, fc.constantFrom(...all), (before, sought) => {
        const registry = started();
        for (const one of before) registry.set(layoutAtom, one);
        registry.set(layoutAtom, {
          ...{ _tag: "reveal", place: "edit", id: sought.id },
        });
        const edit = gridIn(registry, "edit");
        const holder = holderOf(edit, sought);
        const space = spaceOf(edit, holder);
        expect(space?.isFolded).toBe(false);
        expect(space && frontOf(space)).toBe(holder);
      }),
    );
  });

  it("ends a crop only when the button that ends it goes out of sight", async () => {
    await fc.assert(
      fc.property(actions, action, (before, last) => {
        const registry = started();
        for (const one of before) registry.set(layoutAtom, one);
        const isInSight = () => {
          const edit = gridIn(registry, "edit");
          const holder = holderOf(edit, frame);
          const space = spaceOf(edit, holder);
          return space?.isFolded !== true && space?.panels !== undefined
            ? frontOf(space) === holder
            : false;
        };
        const wasInSight = isInSight();
        registry.set(frameToolAtom, "crop");
        registry.set(layoutAtom, last);
        const isEnded = wasInSight && !isInSight();
        expect(registry.get(frameToolAtom)).toBe(isEnded ? null : "crop");
      }),
    );
  });
});

describe("savedLayoutsAtom", () => {
  const name = fc.string({ minLength: 1 });
  const saved = (of: Settings, at: string) => of.savedLayouts?.[at] ?? [];

  it("brings the panels back as they were, and leaves the other places", async () => {
    await fc.assert(
      fc.property(
        actions,
        actions,
        place,
        name,
        (before, after, at, called) => {
          const registry = started();
          for (const one of before) registry.set(layoutAtom, one);
          const kept = gridIn(registry, at);
          registry.set(savedLayoutsAtom, {
            _tag: "save",
            place: at,
            name: called,
          });
          for (const one of after) registry.set(layoutAtom, one);

          // Also in a Fade that is opened later.
          const later = started();
          later.set(settingsAtom, readSettings());
          for (const fade of [registry, later]) {
            const beside = elsewhere(fade, at);
            fade.set(layoutAtom, { _tag: "use", place: at, name: called });
            expect(gridIn(fade, at)).toEqual(kept);
            expect(elsewhere(fade, at)).toEqual(beside);
            expect(layoutsIn(fade, at).saved).toEqual([
              { name: called, grid: kept, isUsed: true },
            ]);
            for (const other of Places.filter((one) => one !== at))
              expect(layoutsIn(fade, other).saved).toEqual([]);
          }
        },
      ),
    );
  });

  it("holds each name once, and moves no panel to save or delete one", async () => {
    const step = fc.record({
      _tag: fc.constantFrom("save", "delete"),
      place,
      name: fc.constantFrom("a", "b", "__proto__"),
    });
    await fc.assert(
      fc.property(actions, fc.array(step), (before, steps) => {
        const registry = started();
        for (const one of before) registry.set(layoutAtom, one);
        const grids = registry.get(layoutAtom);
        const names = new Map(Places.map((at) => [at, new Set<string>()]));
        for (const one of steps) {
          registry.set(savedLayoutsAtom, one);
          const here = names.get(one.place)!;
          if (one._tag === "save") here.add(one.name);
          else here.delete(one.name);
        }
        expect(registry.get(layoutAtom)).toEqual(grids);
        for (const at of Places) {
          const there = layoutsIn(registry, at).saved;
          expect(there.map((one) => one.name)).toEqual([...names.get(at)!]);
          expect(there.every(({ isUsed }) => isUsed)).toBe(true);
        }
      }),
    );
  });

  it("gives one another name, which no other one has", async () => {
    const called = fc.constantFrom("a", "b", "c", "__proto__");
    await fc.assert(
      fc.property(
        fc.uniqueArray(fc.tuple(called, actions), { selector: ([n]) => n }),
        ...[called, called],
        (kept, from, to) => {
          const registry = started();
          for (const [name, before] of kept) {
            for (const one of before) registry.set(layoutAtom, one);
            registry.set(savedLayoutsAtom, {
              _tag: "save",
              place: "edit",
              name,
            });
          }
          const { saved: before } = layoutsIn(registry, "edit");
          registry.set(savedLayoutsAtom, {
            ...{ _tag: "rename", place: "edit", name: from, to },
          });
          const isTaken = kept.some(([name]) => name === to);
          expect(layoutsIn(registry, "edit").saved).toEqual(
            before.map((one) =>
              one.name === from && !isTaken ? { ...one, name: to } : one,
            ),
          );
        },
      ),
    );
  });

  it("says whether the panels are where they started", async () => {
    await fc.assert(
      fc.property(actions, place, (before, at) => {
        const registry = started();
        const start = gridIn(registry, at);
        for (const one of before) registry.set(layoutAtom, one);
        if (layoutsIn(registry, at).own.isUsed)
          expect(gridIn(registry, at)).toEqual(start);
        registry.set(layoutAtom, { _tag: "reset", place: at });
        expect(layoutsIn(registry, at).own.isUsed).toBe(true);
      }),
    );
  });

  it("keeps the spot of a panel that is not there now", async () => {
    await fc.assert(
      fc.property(actions, id, name, (before, gone, called) => {
        const registry = started();
        for (const one of before) registry.set(layoutAtom, one);
        const kept = gridIn(registry, "edit");
        const at = "edit";
        registry.set(savedLayoutsAtom, {
          _tag: "save",
          place: at,
          name: called,
        });
        registry.set(
          ownPanelsAtom,
          all.filter((panel) => panel.id !== gone),
        );
        registry.set(layoutAtom, { _tag: "reset", place: at });
        registry.set(layoutAtom, { _tag: "use", place: at, name: called });
        registry.set(savedLayoutsAtom, {
          _tag: "save",
          place: at,
          name: called,
        });
        registry.set(ownPanelsAtom, all);
        expect(gridIn(registry, "edit")).toEqual(kept);
        expect(saved(registry.get(settingsAtom), at)).toHaveLength(1);
      }),
    );
  });

  it("does nothing for a layout that is not there", async () => {
    await fc.assert(
      fc.property(actions, place, name, (before, at, called) => {
        const registry = started();
        for (const one of before) registry.set(layoutAtom, one);
        const grids = registry.get(layoutAtom);
        registry.set(layoutAtom, { _tag: "use", place: at, name: called });
        expect(registry.get(layoutAtom)).toEqual(grids);
      }),
    );
  });
});
