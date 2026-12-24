import * as fc from "fast-check";
import tgpu from "typegpu";
import { describe, expect, it } from "vitest";
import { createLineSorter, sortLine } from "./pixel-sort";

const Limit = 50;
const isSorted = (cell: number) => cell < Limit;

/** The same effect, written the slow and obvious way. */
function sortedRuns(line: readonly number[], longest: number): number[] {
  const result: number[] = [];
  let run: number[] = [];
  const endRun = () => {
    result.push(...run.sort((a, b) => a - b));
    run = [];
  };
  for (const cell of line) {
    if (run.length === longest) endRun();
    if (isSorted(cell)) {
      run.push(cell);
    } else {
      endRun();
      result.push(cell);
    }
  }
  endRun();
  return result;
}

describe("createLineSorter", () => {
  it("orders each run of its own line, and touches nothing else", async () => {
    const line = fc.array(fc.nat(Limit * 1.2), { maxLength: 80 });
    await fc.assert(
      fc.property(
        ...[line, line, line, fc.integer({ min: 1, max: 80 })],
        (before, sorted, after, longest) => {
          const cells = [...before, ...sorted, ...after];
          const sort = createLineSorter({
            read: (index) => cells[index]!,
            write: (index, cell) => void (cells[index] = cell),
            isSorted,
          });
          sort(before.length, sorted.length, longest);
          expect(cells).toEqual([
            ...before,
            ...sortedRuns(sorted, longest),
            ...after,
          ]);
        },
      ),
    );
  });
});

describe("sortLine", () => {
  it("compiles to a shader", () => {
    expect(tgpu.resolve([sortLine])).toContain("fn sortLine");
  });
});
