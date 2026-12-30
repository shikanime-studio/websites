import { Effect, Stream } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { ModelTagId } from "../codec/exif/exif";
import { concat } from "./bytes";
import { anyRows } from "./rows-fixture";
import { encodeTiff } from "./tiff";
import { readTiff } from "./tiff-fixture";

const bytes = fc
  .uint8Array({ minLength: 1, maxLength: 60 })
  .map((it) => new Uint8Array(it));

describe("encodeTiff", () => {
  it("loses nothing, and says how to read it", async () => {
    await fc.assert(
      fc.property(
        anyRows([8, 16, 32]),
        bytes,
        fc.stringMatching(/^[a-z]{1,20}$/),
        async ({ parts, ...size }, profile, model) => {
          const file = await Effect.runPromise(
            encodeTiff({
              ...{ ...size, rows: Stream.fromIterable(parts), profile },
              tags: [{ tagId: ModelTagId, value: model }],
            }),
          );
          const read = await readTiff(file);
          expect(read).toMatchObject(size);
          expect(read.bytes).toEqual(concat(...parts));
          expect(read.bytesOf(34675)).toEqual(profile);
          const camera = String.fromCharCode(...read.bytesOf(ModelTagId));
          expect(camera).toBe(`${model}\0`);
          // Fractions, or whole numbers.
          expect(read.numbers(339)[0]).toBe(size.depth === 32 ? 3 : 1);
        },
      ),
    );
  });
});
