import { mend, panelsIn, spacesIn } from "@shikanime-studio/design/tiles/grid";
import { PreviewId } from "@shikanime-studio/design/tiles/panels";
import { Equal } from "effect";
import { make as makeRegistry } from "effect/reactivity/AtomRegistry";
import * as fc from "fast-check";
import { Wrench } from "lucide-react";
import { afterEach, describe, expect, it } from "vitest";
import { desksAtom } from "../desks/desk-atoms";
import { settingsAtom } from "../settings";
import { layoutAtom, startsAtom } from "./layout-atoms";
import { ownPanelsAtom } from "./panel-atoms";
import { FilterId } from "./panels";
import { ownPlacesAtom, photos } from "./places";
import { readyLayouts } from "./ready-layouts";
import { isEditGroup } from "./workspaces";

afterEach(() => localStorage.clear());

const started = () => {
  localStorage.clear();
  const registry = makeRegistry();
  registry.set(settingsAtom, {});
  registry.set(ownPlacesAtom, [photos]);
  const ids = new Set(readyLayouts.flatMap(({ grid }) => panelsIn(grid)));
  registry.set(
    ownPanelsAtom,
    Array.from(ids, (id, order) => ({
      ...{ id, order, title: "panel.tools", icon: Wrench },
      ...{ side: "right", stretch: 0, width: 200, height: 100 },
      ...(isEditGroup(id) && { within: "tools" }),
      ...(id === FilterId && { within: PreviewId }),
      places: readyLayouts
        .filter(({ grid }) => panelsIn(grid).includes(id))
        .map(({ place }) => place),
      startsIn: "any",
      Show: () => null,
    })),
  );
  return registry;
};
const ready = fc.constantFrom(...readyLayouts);

/** Without the groups and the filter, which have a home where they have no spot. */
const alwaysThere = (ids: readonly string[]) =>
  ids.filter((id) => !isEditGroup(id) && id !== FilterId).sort();

describe("readyLayouts", () => {
  it("has the same panels in each layout of a place, once", async () => {
    await fc.assert(
      fc.property(ready, ready, (one, other) => {
        expect(mend(one.grid)).toEqual(one.grid);
        if (one.place !== other.place) return;
        expect(alwaysThere(panelsIn(one.grid))).toEqual(
          alwaysThere(panelsIn(other.grid)),
        );
      }),
    );
  });

  it("folds the same in any window", async () => {
    await fc.assert(
      fc.property(ready, ({ grid }) => {
        for (const { panels, isFolded } of spacesIn(grid))
          expect(isFolded === undefined).toBe(panels.includes(PreviewId));
      }),
    );
  });

  it("is how a workspace has the panels that starts with it", async () => {
    await fc.assert(
      fc.property(fc.array(ready), ready, (before, last) => {
        const registry = started();
        registry.set(desksAtom, { _tag: "enter", project: "one" });
        for (const { place, id } of [...before, last]) {
          const starts = registry.get(startsAtom)[place] ?? [];
          const { grid } = starts.find((start) => start.id === id)!;
          registry.set(desksAtom, { _tag: "start", start: id, place, grid });
        }
        const grid = registry.get(layoutAtom)[last.place];
        const starts = registry.get(startsAtom)[last.place] ?? [];
        const same = starts.filter((one) => Equal.equals(one.grid, grid));
        expect(same.map(({ id }) => id)).toEqual([last.id]);
      }),
    );
  });
});
