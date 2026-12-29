import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  createMemoryStore,
  moveBytes,
  readExactly,
  writeExactly,
} from "./store";

const contents = (store: ReturnType<typeof createMemoryStore>) => {
  const bytes = new Uint8Array(store.getSize());
  store.read(bytes, { at: 0 });
  return bytes;
};

const bytes = fc.uint8Array({ minLength: 1, maxLength: 64 });
const at = fc.nat(80);

describe("createMemoryStore", () => {
  it("reads back what was written, and grows with zeros to hold it", async () => {
    await fc.assert(
      fc.property(bytes, bytes, at, (initial, written, start) => {
        const store = createMemoryStore(initial);
        store.write(new Uint8Array(written), { at: start });
        const size = Math.max(initial.length, start + written.length);
        const expected = new Uint8Array(size);
        expected.set(initial);
        expected.set(written, start);
        expect(contents(store)).toEqual(expected);
      }),
    );
  });

  it("keeps the first bytes when cut, and pads with zeros when stretched", async () => {
    await fc.assert(
      fc.property(bytes, at, (initial, size) => {
        const store = createMemoryStore(initial);
        store.truncate(size);
        const expected = new Uint8Array(size);
        expected.set(initial.subarray(0, size));
        expect(contents(store)).toEqual(expected);
      }),
    );
  });
});

describe("moveBytes", () => {
  const move = fc.uint8Array({ minLength: 1, maxLength: 256 }).chain((source) =>
    fc.record({
      source: fc.constant(source),
      from: fc.nat(source.length - 1),
      to: fc.nat(source.length - 1),
      length: fc.nat(source.length),
    }),
  );

  it("does what `copyWithin` does in memory", async () => {
    await fc.assert(
      fc.property(move, ({ source, from, to, length }) => {
        const size = Math.min(length, source.length - Math.max(from, to));
        const store = createMemoryStore(source);
        moveBytes(store, from, to, size);
        expect(contents(store)).toEqual(
          new Uint8Array(source).copyWithin(to, from, from + size),
        );
      }),
    );
  });

  it("does so over the size it copies at once, in both directions", async () => {
    const Chunk = 1024 * 1024;
    const source = Uint8Array.from(
      { length: 2.5 * Chunk },
      (_, i) => (i * 7) % 251,
    );
    await fc.assert(
      fc.property(fc.nat(Chunk), fc.nat(Chunk), (from, to) => {
        const size = source.length - Math.max(from, to);
        const store = createMemoryStore(source);
        moveBytes(store, from, to, size);
        const expected = new Uint8Array(source).copyWithin(
          to,
          from,
          from + size,
        );
        // Comparing megabytes with a matcher would take seconds.
        expect(contents(store).every((byte, i) => byte === expected[i])).toBe(
          true,
        );
      }),
      { numRuns: 5 },
    );
  });
});

describe("readExactly and writeExactly", () => {
  it("refuse a short read, and a short write", async () => {
    await fc.assert(
      fc.property(
        bytes,
        at,
        fc.integer({ min: 1, max: 64 }),
        (all, start, n) => {
          const store = createMemoryStore(all);
          const read = () => readExactly(store, new Uint8Array(n), start);
          if (start + n <= all.length) expect(read).not.toThrow();
          else expect(read).toThrow(RangeError);
        },
      ),
    );
    const full = { ...createMemoryStore(new Uint8Array(4)), write: () => 1 };
    expect(() => writeExactly(full, new Uint8Array(2), 0)).toThrow("1 of 2");
  });
});
