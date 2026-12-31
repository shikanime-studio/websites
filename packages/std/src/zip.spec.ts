import { Buffer } from "node:buffer";
import { crc32 } from "node:zlib";
import { Effect, Stream } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { unzipped } from "./unzipped";
import { sumOf, write } from "./zip";

const files = fc.uniqueArray(
  fc.record({
    name: fc.string({ minLength: 1, unit: "grapheme" }),
    chunks: fc.array(fc.uint8Array({ maxLength: 60 }), { maxLength: 5 }),
  }),
  { selector: ({ name }) => name },
);

describe("the sum of a file", () => {
  it("is the CRC-32 that everyone else gets, in one go or in parts", async () => {
    await fc.assert(
      fc.property(fc.uint8Array(), fc.uint8Array(), (first, then) => {
        const whole = Buffer.concat([first, then]);
        expect(sumOf(then, sumOf(first))).toBe(crc32(whole));
      }),
    );
  });
});

describe("a zip", () => {
  it("gives every file back, whole and in order", async () => {
    await fc.assert(
      fc.asyncProperty(files, async (all) => {
        const entries = all.map(({ name, chunks }) => ({
          name,
          contents: Stream.fromIterable(chunks),
        }));
        const zip = await Effect.runPromise(
          Stream.mkUint8Array(write(Stream.fromIterable(entries))),
        );
        const hex = (bytes: Uint8Array) => Buffer.from(bytes).toString("hex");
        const held = Array.from(unzipped(zip), ([name, bytes]) => [
          name,
          hex(bytes),
        ]);
        expect(held).toEqual(
          all.map(({ name, chunks }) => [name, hex(Buffer.concat(chunks))]),
        );
      }),
    );
  });

  it("lets go of the file it was reading when nobody wants the rest", async () => {
    let isLetGo = false;
    const contents = Stream.forever(Stream.make(new Uint8Array(10))).pipe(
      Stream.ensuring(
        Effect.sync(() => {
          isLetGo = true;
        }),
      ),
    );
    await write(Stream.make({ name: "a", contents })).pipe(
      Stream.take(9),
      Stream.runDrain,
      Effect.runPromise,
    );
    expect(isLetGo).toBe(true);
  });
});
