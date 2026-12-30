import * as fc from "fast-check";
import { expect, it } from "vitest";
import { board, cells } from "./duel";
import { spotOn } from "./spot";

const shown = (width: number, height: number) => {
  const over = document.createElement("canvas");
  over.getBoundingClientRect = () => new DOMRect(0, 0, width, height);
  return over;
};

it("finds people on a board of any size, as the picture covers it", async () => {
  await fc.assert(
    fc.property(
      fc.constantFrom(...cells),
      fc.integer({ min: 200, max: 4000 }),
      fc.integer({ min: 200, max: 4000 }),
      (cell, width, height) => {
        const scale = Math.max(width / board.width, height / board.height);
        const whole = spotOn(shown(board.width, board.height), cell);
        const { left, top } = spotOn(shown(width, height), cell);
        expect(left - width / 2).toBeCloseTo(
          (whole.left - board.width / 2) * scale,
        );
        expect(top - height / 2).toBeCloseTo(
          (whole.top - board.height / 2) * scale,
        );
      },
    ),
  );
});
