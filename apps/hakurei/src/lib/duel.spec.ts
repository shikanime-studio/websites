import type { Turn } from "./duel";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  answers,
  apart,
  board,
  cast,
  cells,
  end,
  isMarked,
  middle,
  remilia,
  same,
  start,
  stepsFrom,
  walk,
} from "./duel";

/** A turn after anything that somebody may do in it. */
const played = fc
  .array(
    fc.oneof(
      fc.constantFrom(...cells).map((to) => (turn: Turn) => walk(turn, to)),
      fc.constant(cast),
    ),
    { maxLength: 8 },
  )
  .map((moves) => moves.reduce((turn, move) => move(turn), start));

describe("one turn of a duel", () => {
  it("never spends what is not there, nor walks into Remilia", async () => {
    await fc.assert(
      fc.property(played, ({ steps, points, hero }) => {
        expect(steps).toBeGreaterThanOrEqual(0);
        expect(points).toBeGreaterThanOrEqual(0);
        expect(same(hero, remilia)).toBe(false);
      }),
    );
  });

  it("always ends with one answer, which then stays", async () => {
    await fc.assert(
      fc.property(played, fc.constantFrom(...cells), (turn, to) => {
        const over = end(turn);
        expect(answers).toContain(over.answer);
        expect(walk(cast(end(over)), to)).toEqual(over);
      }),
    );
  });

  it("hits whoever stays in the marks, unless the card broke", async () => {
    await fc.assert(
      fc.property(played, (turn) => {
        const { answer } = end(turn);
        if (answer === "broken") return;
        expect(answer === "hit").toBe(isMarked(turn.hero));
      }),
    );
  });

  it("lets people find every answer from where they start", () => {
    const walked = cells.map((to) => end(walk(start, to)).answer);
    expect(new Set([...walked, cast(cast(start)).answer])).toEqual(
      new Set(answers),
    );
  });

  it("counts a diagonal as one step", () => {
    const steps = stepsFrom({ x: 6, y: 6 });
    for (const cell of cells) {
      if (cell.y < 2) continue;
      expect(steps.get(cell.x + cell.y * 7)).toBe(apart(cell, { x: 6, y: 6 }));
    }
  });

  it("lays all of the board in the picture", () => {
    for (const { left, top } of cells.map(middle)) {
      expect(left).toBeGreaterThan(board.tile / 2 - 1);
      expect(left).toBeLessThan(board.width - board.tile / 2 + 1);
      expect(top).toBeLessThan(board.height - board.tile / 4);
    }
  });
});
