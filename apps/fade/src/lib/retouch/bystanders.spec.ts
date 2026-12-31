import type { Point } from "../photos/zoom";
import type { PlacedShape } from "./retouch";
import { PhotoParts } from "@shikanime-studio/images/people";
import { spotPieces } from "@shikanime-studio/images";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { bystandersIn } from "./bystanders";

/** People as blocks of cells: a body, and legs that are apart. */
interface Figure {
  readonly left: number;
  readonly top: number;
  readonly half: number;
}
const Width = 160;
const Height = 120;

const isOf = ({ left, top, half }: Figure, x: number, y: number) => {
  const [across, down] = [Math.abs(x - left), (y - top) / half];
  const isBody = across < half * 0.8 && down >= 0 && down < 2;
  const isLeg = across > half * 0.3 && across < half * 0.8;
  return isBody || (isLeg && down >= 2 && down < 4);
};

function mapOf(figures: readonly Figure[]) {
  const people = new Uint8Array(Width * Height);
  const parts = new Uint8Array(Width * Height * PhotoParts.length);
  for (let at = 0; at < people.length; at++) {
    const [x, y] = [at % Width, Math.floor(at / Width)];
    const owner = figures.findIndex((figure) => isOf(figure, x, y));
    people[at] = Math.max(owner, 0);
    const part = PhotoParts.indexOf(owner < 0 ? "backdrop" : "clothes");
    parts[part * people.length + at] = 255;
  }
  return {
    ...{ width: Width, height: Height, people, parts },
    count: figures.length,
  };
}

const photo = { width: Width * 20, height: Height * 20 };

/** How far a cell is from the lines of a stroke, in heights of the photo. */
function awayFrom(shapes: readonly PlacedShape[], { x, y }: Point): number {
  const lines = shapes.flatMap((shape) =>
    spotPieces({ ...shape, fromX: 0, fromY: 0, clone: true }, photo).map(
      (piece) => ({ ...piece, size: shape.size }),
    ),
  );
  return Math.min(
    Infinity,
    ...lines.map(({ start, end, size }) => {
      const [across, down] = [end.x - start.x, end.y - start.y];
      const [fromX, fromY] = [x - start.x, y - start.y];
      const long = Math.max(across ** 2 + down ** 2, 1e-12);
      const at = Math.min(
        Math.max((fromX * across + fromY * down) / long, 0),
        1,
      );
      return Math.hypot(fromX - at * across, fromY - at * down) / size;
    }),
  );
}

const main: Figure = { left: 80, top: 10, half: 26 };
/** Someone who is behind, beside or partly hidden by who the photo is of. */
const smallOnes = fc.record({
  left: fc.integer({ min: 5, max: Width - 5 }),
  top: fc.integer({ min: 5, max: Height - 30 }),
  half: fc.integer({ min: 5, max: 9 }),
});
const middleOf = (at: number): Point => ({
  x: ((at % Width) + 0.5) / Height,
  y: (Math.floor(at / Width) + 0.5) / Height,
});

describe("bystandersIn", () => {
  it("goes over all of who is behind, and never over who is in front", async () => {
    await fc.assert(
      fc.property(smallOnes, (small) => {
        const figures = [main, small];
        const found = bystandersIn(mapOf(figures), photo);
        const shapes = found.flatMap((one) => one.shapes);
        for (let at = 0; at < Width * Height; at++) {
          const [x, y] = [at % Width, Math.floor(at / Width)];
          const away = () => awayFrom(shapes, middleOf(at));
          if (isOf(main, x, y)) {
            if (Math.abs(x - small.left) < 20)
              expect(away()).toBeGreaterThan(1);
          } else if (isOf(small, x, y)) {
            const isFree = [-4, 0, 4].every((right) =>
              [-4, 0, 4].every((down) => !isOf(main, x + right, y + down)),
            );
            if (isFree) expect(away()).toBeLessThan(1);
          }
        }
      }),
      { numRuns: 40 },
    );
  });

  it("takes nobody for one who is behind when all are about as large", async () => {
    const sizes = fc.array(fc.integer({ min: 14, max: 19 }), {
      ...{ minLength: 1, maxLength: 3 },
    });
    await fc.assert(
      fc.property(sizes, (halves) => {
        const figures = halves.map((half, i) => ({
          ...{ left: 25 + i * 50, top: 20, half },
        }));
        expect(bystandersIn(mapOf(figures), photo)).toEqual([]);
      }),
    );
  });

  it("finds nobody in a photo without people", () => {
    expect(bystandersIn(mapOf([]), photo)).toEqual([]);
  });

  it("goes over someone in one stroke, and keeps what may not be copied", async () => {
    await fc.assert(
      fc.property(fc.integer({ min: 12, max: 45 }), (left) => {
        const small = { left, top: 40, half: 7 };
        const [found, ...rest] = bystandersIn(mapOf([small, main]), photo);
        expect(rest).toEqual([]);
        expect(found?.shapes).toHaveLength(1);
        const { others } = found!;
        const inMain = { x: 80.5 / Height, y: 30.5 / Height };
        expect(awayFrom(others, inMain)).toBeLessThan(1);
        const inSmall = { x: (left + 0.5) / Height, y: 45.5 / Height };
        expect(awayFrom(others, inSmall)).toBeGreaterThan(1);
      }),
    );
  });
});
