import { Effect, Stream } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { inParts, ownBytes, partCount, partLength, PartSize } from "./parts";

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

describe("partLength", () => {
  it("adds up to the file, with no part that is empty", async () => {
    await fc.assert(
      fc.property(fc.nat(20 * PartSize), (size) => {
        const lengths = Array.from({ length: partCount(size) }, (_, part) =>
          partLength(size, part),
        );
        expect(lengths.reduce((sum, length) => sum + length, 0)).toBe(size);
        expect(lengths.every((length) => length > 0)).toBe(true);
        expect(partLength(size, lengths.length)).toBe(0);
      }),
    );
  });
});
