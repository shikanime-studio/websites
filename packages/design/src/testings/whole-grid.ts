import type { Part } from "../tiles/grid";
import { expect } from "vitest";
import { panelsIn, spacesIn } from "../tiles/grid";
import { PreviewId } from "../tiles/panels";

/** What always holds of a grid, whatever is done to it. */
export function expectWhole(grid: Part): void {
  const placed = panelsIn(grid);
  expect(placed).toContain(PreviewId);
  expect(new Set(placed).size).toBe(placed.length);
  for (const { panels } of spacesIn(grid)) expect(panels).not.toEqual([]);
  const expectLines = (part: Part) => {
    if (part._tag !== "line") return;
    expect(part.parts.length).toBeGreaterThan(1);
    for (const one of part.parts) {
      if (one._tag === "line") expect(one.axis).not.toBe(part.axis);
      expectLines(one);
    }
  };
  expectLines(grid);
}
