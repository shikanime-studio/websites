import { mend, panelsIn, spacesIn } from "@shikanime-studio/design/tiles/grid";
import { PreviewId } from "@shikanime-studio/design/tiles/panels";
import { make as makeRegistry } from "effect/reactivity/AtomRegistry";
import * as fc from "fast-check";
import { Wrench } from "lucide-react";
import { afterEach, describe, expect, it } from "vitest";
import { settingsAtom } from "../settings";
import { layoutAtom, savedLayoutsAtom } from "./layout-atoms";
import { ownPanelsAtom } from "./panel-atoms";
import { FilterId } from "./panels";
import { edit, library, ownPlacesAtom } from "./places";
import { readyLayouts } from "./ready-layouts";
import { isEditGroup } from "./workspaces";

afterEach(() => localStorage.clear());

const started = () => {
  const registry = makeRegistry();
  registry.set(settingsAtom, {});
  registry.set(ownPlacesAtom, [library, edit]);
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

  it("is what the panels are like once it is chosen, whatever was before", async () => {
    await fc.assert(
      fc.property(fc.array(ready), ready, (before, last) => {
        const registry = started();
        for (const { place, id } of [...before, last])
          registry.set(layoutAtom, { _tag: "ready", place, id });
        const choices = registry.get(savedLayoutsAtom)[last.place]!;
        expect(choices.own.isUsed).toBe(false);
        expect(
          choices.ready.filter(({ isUsed }) => isUsed).map(({ id }) => id),
        ).toEqual([last.id]);
      }),
    );
  });
});
