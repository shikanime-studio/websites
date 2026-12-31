import { Effect, Stream } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { readLayers } from "../testings/photoshop";
import { encodeLayers } from "./photoshop";
import { toDepth } from "./pixels";

const level = fc.integer({ min: 0, max: 0xffff });
const size = fc.record({
  width: fc.integer({ min: 1, max: 9 }),
  height: fc.integer({ min: 1, max: 9 }),
  depth: fc.constantFrom(8 as const, 16 as const),
});

const layered = size.chain((shape) => {
  const length = shape.width * shape.height * 4;
  const pixels = fc
    .array(level, { minLength: length, maxLength: length })
    .map((values) => Uint16Array.from(values));
  return fc.record({
    shape: fc.constant(shape),
    rowsEach: fc.integer({ min: 1, max: 9 }),
    layers: fc.array(
      fc.record({
        name: fc.string({ unit: "binary", maxLength: 60 }),
        opacity: fc.double({ min: 0, max: 1, noNaN: true }),
        picture: pixels,
        mask: fc.option(pixels),
      }),
      { minLength: 1, maxLength: 4 },
    ),
  });
});

const picked = (pixels: Uint16Array, channel: number, depth: 8 | 16) =>
  Array.from({ length: pixels.length / 4 }, (_, i) =>
    toDepth(pixels[i * 4 + channel]!, depth),
  );

describe("encodeLayers", () => {
  it("keeps every layer, as Photoshop writes them", async () => {
    await fc.assert(
      fc.property(layered, async ({ shape, rowsEach, layers }) => {
        const rowsOf = (pixels: Uint16Array) => {
          const step = rowsEach * shape.width * 4;
          const count = Math.ceil(pixels.length / step);
          return Stream.fromIterable(
            Array.from(
              { length: count },
              (_, i) => new Uint16Array(pixels.slice(i * step, (i + 1) * step)),
            ),
          );
        };
        let isOpen = false;
        const file = await Effect.runPromise(
          encodeLayers(
            shape,
            layers.map(({ name, opacity, picture, mask }) => ({
              ...{ name, opacity },
              draw: Effect.acquireRelease(
                Effect.sync(() => {
                  // The one before has made room for it.
                  expect(isOpen).toBe(false);
                  isOpen = true;
                  return {
                    picture: rowsOf(picture),
                    mask: mask && rowsOf(mask),
                  };
                }),
                () => Effect.sync(() => (isOpen = false)),
              ),
            })),
          ),
        );
        const read = await readLayers(new Uint8Array(await file.arrayBuffer()));
        expect(read.title).toBe("Adobe Photoshop Document Data Block\0");
        expect(read.depth).toBe(shape.depth);
        expect(read.isWhole).toBe(true);
        expect(read.layers).toHaveLength(layers.length);
        layers.forEach(({ name, opacity, picture, mask }, i) => {
          const layer = read.layers[i]!;
          expect(layer).toMatchObject({
            ...{ width: shape.width, height: shape.height, name },
            ...{ blend: "8BIMnorm", unicode: "8BIMluni" },
            opacity: Math.round(opacity * 255),
          });
          expect(layer.short.length).toBeLessThanOrEqual(31);
          const planes = [
            ...([0, 1, 2] as const).map(
              (channel) =>
                [channel, picked(picture, channel, shape.depth)] as const,
            ),
            [-1, picked(picture, 3, shape.depth)] as const,
            ...(mask ? [[-2, picked(mask, 3, shape.depth)] as const] : []),
          ];
          expect(layer.planes).toEqual(new Map(planes));
          expect(layer.mask).toBe(mask ? 20 : 0);
        });
      }),
    );
  });
});
