import type { Bytes } from "../output/bytes";
import * as fc from "fast-check";

/** The rows of a small picture, as many at a time, but for the last. */
export const anyRows = <Depth extends 8 | 16 | 32>(depths: readonly Depth[]) =>
  fc
    .record({
      width: fc.integer({ min: 1, max: 9 }),
      height: fc.integer({ min: 1, max: 9 }),
      channels: fc.constantFrom(3 as const, 4 as const),
      depth: fc.constantFrom(...depths),
      rowsEach: fc.integer({ min: 1, max: 10 }),
    })
    .chain(({ rowsEach, ...size }) => {
      const { width, height, channels, depth } = size;
      const rowBytes = (width * channels * depth) / 8;
      const length = rowBytes * height;
      return fc
        .uint8Array({ minLength: length, maxLength: length })
        .map((bytes) => {
          const parts: Bytes[] = [];
          for (let row = 0; row < height; row += rowsEach) {
            const from = row * rowBytes;
            parts.push(
              new Uint8Array(bytes.slice(from, from + rowsEach * rowBytes)),
            );
          }
          return { ...size, parts };
        });
    });
