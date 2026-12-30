import type { Bytes } from "./bytes";
import { Effect, Stream } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { concat, readAll } from "./bytes";
import { deflating } from "./deflating";

const parts = fc.array(
  fc
    .uint8Array({ minLength: 1, maxLength: 200 })
    .map((value): Bytes => new Uint8Array(value)),
);

describe("deflating", () => {
  it("packs all that comes, as one", async () => {
    await fc.assert(
      fc.property(parts, async (list) => {
        const packed = await Effect.runPromise(
          deflating(Stream.fromIterable(list)),
        );
        const unpacked = packed
          .stream()
          .pipeThrough(new DecompressionStream("deflate"));
        expect(await readAll(unpacked)).toEqual(concat(...list));
      }),
    );
  });

  it("fails with what the stream failed with, wherever that is", async () => {
    await fc.assert(
      fc.property(parts, fc.string(), async (list, reason) => {
        const broken = Stream.concat(
          Stream.fromIterable(list),
          Stream.fail(reason),
        );
        const error = await Effect.runPromise(Effect.flip(deflating(broken)));
        expect(error).toBe(reason);
      }),
    );
  });
});
