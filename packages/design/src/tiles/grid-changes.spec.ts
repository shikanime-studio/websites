import type { Part } from "./grid";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { gridChanges, grids, ids, panelLists } from "../testings/grids";
import { expectWhole } from "../testings/whole-grid";
import { complete, frontOf, mend, panelsIn, spaceOf } from "./grid";
import { changeGrid, holderOf } from "./grid-changes";
import { PreviewId } from "./panels";

const arranged = fc.tuple(grids, panelLists).map(([stored, panels]) => ({
  grid: complete(mend(stored), panels),
  panels,
}));
const sorted = (grid: Part) => [...panelsIn(grid)].sort();

describe("changeGrid", () => {
  it("keeps the grid whole, whatever is asked", async () => {
    await fc.assert(
      fc.property(
        arranged,
        fc.array(gridChanges, { maxLength: 8 }),
        ({ grid, panels }, changes) => {
          const after = changes.reduce(
            (now, change) => changeGrid(now, change, panels),
            grid,
          );
          expectWhole(after);
        },
      ),
    );
  });

  it("only takes a panel away that is put back", async () => {
    await fc.assert(
      fc.property(arranged, gridChanges, ({ grid, panels }, change) => {
        fc.pre(change._tag !== "move");
        const after = changeGrid(grid, change, panels);
        const isGone = (id: string) =>
          change._tag === "putBack" && change.id === id && id !== PreviewId;
        expect(sorted(after)).toEqual(sorted(grid).filter((id) => !isGone(id)));
      }),
    );
  });

  it("has a panel that is asked for in front, or the one it is in", async () => {
    await fc.assert(
      fc.property(arranged, ids, ({ grid, panels }, id) => {
        const sought = panels.find((one) => one.id === id);
        const after = changeGrid(grid, { _tag: "reveal", id }, panels);
        if (!sought) {
          expect(after).toBe(grid);
          return;
        }
        const holder = holderOf(grid, sought);
        const space = spaceOf(after, holder);
        fc.pre(space !== undefined);
        expect(frontOf(space)).toBe(holder);
        expect(space.isFolded).toBe(false);
      }),
    );
  });
});
