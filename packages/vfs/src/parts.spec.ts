import { Effect, Stream } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { inParts, ownBytes } from "./parts";

describe("ownBytes", () => {
  it("keeps the bytes, and copies them only from shared memory", async () => {
    await fc.assert(
      fc.property(
        fc.uint8Array(),
        fc.nat(8),
        fc.boolean(),
        (bytes, offset, isShared) => {
          const Memory = isShared ? SharedArrayBuffer : ArrayBuffer;
          const memory = new Memory(offset + bytes.length);
          const chunk = new Uint8Array(memory, offset);
          chunk.set(bytes);
          const own = ownBytes(chunk);
          expect([...own]).toEqual([...bytes]);
          expect(own.buffer === chunk.buffer).toBe(!isShared);
        },
      ),
    );
  });
});

describe("inParts", () => {
  it("keeps the bytes, in parts that are full but for the last", async () => {
    const chunks = fc.array(fc.uint8Array().map((all) => all.slice()));
    await fc.assert(
      fc.property(
        chunks,
        fc.integer({ min: 1, max: 30 }),
        async (all, size) => {
          const parts = await Effect.runPromise(
            Stream.runCollect(inParts(Stream.fromIterable(all), size)),
          );
          const bytes = all.flatMap((chunk) => [...chunk]);
          expect(parts.flatMap((part) => [...part])).toEqual(bytes);
          expect(parts).toHaveLength(Math.ceil(bytes.length / size));
          expect(parts.slice(0, -1).every((part) => part.length === size)).toBe(
            true,
          );
        },
      ),
    );
  });

  it("gives only full parts of bytes that are cut off", async () => {
    await fc.assert(
      fc.property(
        fc.nat(50),
        fc.integer({ min: 1, max: 30 }),
        async (length, size) => {
          const lengths: number[] = [];
          const cut = Stream.concat(
            Stream.succeed(new Uint8Array(length)),
            Stream.fail("cut"),
          );
          const error = await Effect.runPromise(
            Effect.flip(
              Stream.runForEach(inParts(cut, size), (part) =>
                Effect.sync(() => lengths.push(part.length)),
              ),
            ),
          );
          expect(error).toBe("cut");
          expect(lengths).toEqual(
            Array.from({ length: Math.floor(length / size) }).fill(size),
          );
        },
      ),
    );
  });
});
