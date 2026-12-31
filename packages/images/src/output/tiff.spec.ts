import { Effect, Stream } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { ModelTagId } from "../codec/exif/exif";
import { anyRows } from "../testings/rows";
import { readTiff } from "../testings/tiff";
import { concat } from "./bytes";
import { encodeTiff } from "./tiff";

const bytes = fc
  .uint8Array({ minLength: 1, maxLength: 60 })
  .map((it) => new Uint8Array(it));

const long = bytes.filter(({ length }) => length > 4);

describe("encodeTiff", () => {
  it("loses nothing, and says how to read it", async () => {
    await fc.assert(
      fc.property(
        anyRows([8, 16, 32]),
        bytes,
        fc.stringMatching(/^[a-z]{1,20}$/),
        fc.record(
          // Fewer than five bytes would stand in the directory itself.
          { layers: long, notes: long },
          { requiredKeys: [] },
        ),
        async ({ parts, ...size }, profile, model, { layers, notes }) => {
          const file = await Effect.runPromise(
            encodeTiff({
              ...{ ...size, rows: Stream.fromIterable(parts), profile },
              tags: [{ tagId: ModelTagId, value: model }],
              ...{ layers: layers && new Blob([layers]), notes },
            }),
          );
          const read = await readTiff(file);
          expect(read).toMatchObject(size);
          expect(read.bytes).toEqual(concat(...parts));
          expect(read.bytesOf(34675)).toEqual(profile);
          const camera = String.fromCharCode(...read.bytesOf(ModelTagId));
          expect(camera).toBe(`${model}\0`);
          for (const [tag, added] of [
            [37724, layers],
            [700, notes],
          ] as const) {
            expect(read.has(tag)).toBe(added !== undefined);
            if (added) expect(read.bytesOf(tag)).toEqual(added);
          }
          // Fractions, or whole numbers.
          expect(read.numbers(339)[0]).toBe(size.depth === 32 ? 3 : 1);
        },
      ),
    );
  });
});
