import type { Settings } from "../settings";
import type { LayoutAction } from "./layout-atoms";
import type { Panel } from "./panel-atoms";
import type { Place } from "./workspaces";
import { make as makeRegistry } from "effect/reactivity/AtomRegistry";
import * as fc from "fast-check";
import { Wrench } from "lucide-react";
import { afterEach, describe, expect, it } from "vitest";
import { readSettings, settingsAtom } from "../settings";
import { complete, frontOf, panelsIn, photoPart, spaceOf } from "./grid";
import { spots } from "./grid.arbitrary";
import { holderOf, layoutAtom, savedLayoutsAtom } from "./layout-atoms";
import { ownPanelsAtom } from "./panel-atoms";
import { frameToolAtom } from "./workspace-atoms";
import { Places } from "./workspaces";

afterEach(() => localStorage.clear());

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
  { ...base, id: "versions", side: "left", places: ["edit"] },
];

const started = () => {
  const registry = makeRegistry();
  registry.set(settingsAtom, {});
  registry.set(ownPanelsAtom, all);
  return registry;
};

const place = fc.constantFrom(...Places);
const id = fc.constantFrom(...all.map((panel) => panel.id));
/** Next to the panels that there are. */
const spot = fc
  .tuple(spots, id)
  .map(([one, panel]) =>
    one._tag !== "along" && one.panel !== null ? { ...one, panel } : one,
  );
const action: fc.Arbitrary<LayoutAction> = fc.oneof(
  fc.record({
    ...{ _tag: fc.constant("fold"), place },
    ...{ ids: fc.array(id), isFolded: fc.boolean() },
  }),
  fc.record({ _tag: fc.constant("reveal"), place, id }),
  fc.record({ _tag: fc.constant("move"), place, id, spot }),
  fc.record({ _tag: fc.constant("putBack"), place, id }),
  fc.record({ _tag: fc.constant("reset"), place }),
);
const actions = fc.array(action, { maxLength: 8 });

describe("layoutAtom", () => {
  it("changes one place and leaves the other", async () => {
    await fc.assert(
      fc.property(actions, action, (before, last) => {
        const registry = started();
        for (const one of before) registry.set(layoutAtom, one);
        const other = last.place === "edit" ? "library" : "edit";
        const kept = registry.get(layoutAtom)[other];
        registry.set(layoutAtom, last);
        expect(registry.get(layoutAtom)[other]).toEqual(kept);
      }),
    );
  });

  it("never loses a panel, and a reset is to how it started", async () => {
    await fc.assert(
      fc.property(actions, place, (before, at) => {
        const registry = started();
        const start = registry.get(layoutAtom)[at];
        const here = all.filter(({ places }) => places.includes(at));
        expect(start).toEqual(complete(photoPart, here));
        for (const one of before) registry.set(layoutAtom, one);
        const grid = registry.get(layoutAtom)[at];
        for (const panel of here)
          expect(panelsIn(grid)).toContain(holderOf(grid, panel));
        registry.set(layoutAtom, { _tag: "reset", place: at });
        expect(registry.get(layoutAtom)[at]).toEqual(start);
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
        const grid = registry.get(layoutAtom)[at];
        for (const one of all.filter(({ places }) => places.includes(at))) {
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
        const { edit } = registry.get(layoutAtom);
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
          const { edit } = registry.get(layoutAtom);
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
  const saved = (of: Settings, at: Place) => of.savedLayouts?.[at] ?? [];

  it("brings the panels back as they were, and leaves the other place", async () => {
    await fc.assert(
      fc.property(
        actions,
        actions,
        place,
        name,
        (before, after, at, called) => {
          const registry = started();
          for (const one of before) registry.set(layoutAtom, one);
          const kept = registry.get(layoutAtom)[at];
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
            const other = at === "edit" ? "library" : "edit";
            const beside = fade.get(layoutAtom)[other];
            fade.set(layoutAtom, { _tag: "use", place: at, name: called });
            expect(fade.get(layoutAtom)[at]).toEqual(kept);
            expect(fade.get(layoutAtom)[other]).toEqual(beside);
            expect(fade.get(savedLayoutsAtom)[at].saved).toEqual([
              { name: called, isUsed: true },
            ]);
            expect(fade.get(savedLayoutsAtom)[other].saved).toEqual([]);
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
        const names = { library: new Set<string>(), edit: new Set<string>() };
        for (const one of steps) {
          registry.set(savedLayoutsAtom, one);
          const here = names[one.place];
          if (one._tag === "save") here.add(one.name);
          else here.delete(one.name);
        }
        expect(registry.get(layoutAtom)).toEqual(grids);
        for (const at of Places) {
          const there = registry.get(savedLayoutsAtom)[at].saved;
          expect(there.map((one) => one.name)).toEqual([...names[at]]);
          expect(there.every(({ isUsed }) => isUsed)).toBe(true);
        }
      }),
    );
  });

  it("says whether the panels are where they started", async () => {
    await fc.assert(
      fc.property(actions, place, (before, at) => {
        const registry = started();
        const start = registry.get(layoutAtom)[at];
        for (const one of before) registry.set(layoutAtom, one);
        const { isOwn } = registry.get(savedLayoutsAtom)[at];
        if (isOwn) expect(registry.get(layoutAtom)[at]).toEqual(start);
        registry.set(layoutAtom, { _tag: "reset", place: at });
        expect(registry.get(savedLayoutsAtom)[at].isOwn).toBe(true);
      }),
    );
  });

  it("keeps the spot of a panel that is not there now", async () => {
    await fc.assert(
      fc.property(actions, id, name, (before, gone, called) => {
        const registry = started();
        for (const one of before) registry.set(layoutAtom, one);
        const kept = registry.get(layoutAtom).edit;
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
        expect(registry.get(layoutAtom).edit).toEqual(kept);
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
