import type { LayoutAction } from "./layout-atoms";
import type { Panel } from "./panel-atoms";
import { spots } from "@shikanime-studio/design/testings/grids";
import {
  complete,
  frontOf,
  panelsIn,
  previewPart,
  spaceOf,
} from "@shikanime-studio/design/tiles/grid";
import { holderOf } from "@shikanime-studio/design/tiles/grid-changes";
import { make as makeRegistry } from "effect/reactivity/AtomRegistry";
import * as fc from "fast-check";
import { Wrench } from "lucide-react";
import { afterEach, describe, expect, it } from "vitest";
import { desksAtom } from "../desks/desk-atoms";
import { settingsAtom } from "../settings";
import { layoutAtom, startsAtom } from "./layout-atoms";
import { ownPanelsAtom } from "./panel-atoms";
import { isIn } from "./panels";
import { ownPlacesAtom, photos } from "./places";
import { frameToolAtom } from "./workspace-atoms";

afterEach(() => localStorage.clear());

/** One that a plugin adds, besides those of Fade. */
const places = [photos, { ...photos, id: "added", order: 30 }];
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
  localStorage.clear();
  const registry = makeRegistry();
  registry.set(settingsAtom, {});
  registry.set(ownPlacesAtom, places);
  registry.set(ownPanelsAtom, all);
  return registry;
};
type Fade = ReturnType<typeof started>;
const gridIn = (fade: Fade, at: string) => fade.get(layoutAtom)[at]!;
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

describe("workspaces", () => {
  const project = fc.constantFrom("one", "two", "three");
  const enter = (fade: Fade, of: string) =>
    fade.set(desksAtom, { _tag: "enter", project: of });

  it("keep their panels, whatever is moved in others", async () => {
    const visits = fc.array(fc.tuple(project, actions), { maxLength: 6 });
    await fc.assert(
      fc.property(visits, (all) => {
        const registry = started();
        const left = new Map<string, unknown>();
        for (const [of, moves] of all) {
          enter(registry, of);
          if (left.has(of))
            expect(registry.get(layoutAtom)).toEqual(left.get(of));
          for (const one of moves) registry.set(layoutAtom, one);
          left.set(of, registry.get(layoutAtom));
        }
      }),
    );
  });

  it("start as the panels were left last, but for one of other work", async () => {
    await fc.assert(
      fc.property(actions, actions, place, (before, after, at) => {
        const registry = started();
        enter(registry, "one");
        for (const one of before) registry.set(layoutAtom, one);
        const usual = registry.get(layoutAtom);
        const { id, grid } = registry.get(startsAtom)[at]![0]!;
        registry.set(desksAtom, { _tag: "start", start: id, place: at, grid });
        expect(gridIn(registry, at)).toEqual(grid);
        for (const one of after) registry.set(layoutAtom, one);
        enter(registry, "two");
        expect(registry.get(layoutAtom)).toEqual(usual);
      }),
    );
  });

  it("can start with a layout that was saved before", async () => {
    await fc.assert(
      fc.property(actions, place, fc.string(), (before, at, name) => {
        const registry = started();
        for (const one of before) registry.set(layoutAtom, one);
        const kept = gridIn(registry, at);
        const savedLayouts = { [at]: [{ name, grid: kept }] };
        registry.set(settingsAtom, { savedLayouts });
        const last = registry.get(startsAtom)[at]!.at(-1);
        expect(last).toMatchObject({ title: { name }, grid: kept });
      }),
    );
  });
});
