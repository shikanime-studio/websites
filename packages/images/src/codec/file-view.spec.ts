import type { ByteRange } from "./file-view";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { analyzeTiff } from "./analyze";
import { buildTiff } from "./exif/exif-fixture";
import { addRange, FileDataView } from "./file-view";
import { applyRelocation } from "./mutate";
import { createMemoryStore } from "./store";

/** Every getter and setter, looked up by name. */
type Accessors = Record<
  string,
  (offset: number, ...rest: unknown[]) => unknown
>;

const contents = (view: FileDataView) => view.getBytes(0, view.byteLength);

/** The offsets a list of ranges covers. */
const covered = (ranges: readonly ByteRange[]) =>
  new Set(
    ranges.flatMap(({ start, end }) =>
      Array.from({ length: Math.max(0, end - start) }, (_, i) => start + i),
    ),
  );

const range = fc
  .tuple(fc.nat(40), fc.nat(10))
  .map(([start, length]) => ({ start, end: start + length }));

describe("addRange", () => {
  it("covers exactly the bytes added, in order and with gaps between", async () => {
    await fc.assert(
      fc.property(fc.array(range), (added) => {
        const ranges = added.reduce<readonly ByteRange[]>(addRange, []);
        expect(covered(ranges)).toEqual(
          new Set([...covered(added)].sort((a, b) => a - b)),
        );
        for (const [i, { start, end }] of ranges.entries()) {
          expect(end).toBeGreaterThan(start);
          if (i > 0) expect(start).toBeGreaterThan(ranges[i - 1]!.end);
        }
      }),
    );
  });
});

describe("the native DataView contract", () => {
  const Size = 16;
  const integer = (bits: number, signed: boolean) =>
    fc.integer({
      min: signed ? -(2 ** (bits - 1)) : 0,
      max: 2 ** (signed ? bits - 1 : bits) - 1,
    });
  const accessor = (type: string, size: number, value: fc.Arbitrary<unknown>) =>
    fc.record({
      type: fc.constant(type),
      size: fc.constant(size),
      value,
      at: fc.integer({ min: -2, max: Size + 1 }),
      le: fc.option(fc.boolean(), { nil: undefined }),
    });
  const access = fc.oneof(
    accessor("Int8", 1, integer(8, true)),
    accessor("Uint8", 1, integer(8, false)),
    accessor("Int16", 2, integer(16, true)),
    accessor("Uint16", 2, integer(16, false)),
    accessor("Int32", 4, integer(32, true)),
    accessor("Uint32", 4, integer(32, false)),
    accessor("Float32", 4, fc.float()),
    accessor("Float64", 8, fc.double()),
    accessor(
      "BigInt64",
      8,
      fc.bigInt({ min: -(2n ** 63n), max: 2n ** 63n - 1n }),
    ),
    accessor("BigUint64", 8, fc.bigInt({ min: 0n, max: 2n ** 64n - 1n })),
  );

  it("holds for any sequence of calls, in bounds or out", async () => {
    await fc.assert(
      fc.property(fc.array(access, { maxLength: 20 }), (accesses) => {
        const bytes = new Uint8Array(Size);
        const native = new DataView(bytes.buffer) as unknown as Accessors;
        const view = new FileDataView(createMemoryStore(bytes));
        const file = view as unknown as Accessors;
        const written: ByteRange[] = [];
        for (const { type, size, value, at, le } of accesses) {
          if (at < 0 || at + size > Size) {
            expect(() => native[`set${type}`]!(at, value, le)).toThrow(
              RangeError,
            );
            expect(() => file[`set${type}`]!(at, value, le)).toThrow(
              RangeError,
            );
            expect(() => file[`get${type}`]!(at, le)).toThrow(RangeError);
            continue;
          }
          native[`set${type}`]!(at, value, le);
          file[`set${type}`]!(at, value, le);
          written.push({ start: at, end: at + size });
          expect(file[`get${type}`]!(at, le)).toEqual(
            native[`get${type}`]!(at, le),
          );
        }
        expect(contents(view)).toEqual(bytes);
        // What a save copies is what was written, no more and no less.
        expect(view.dirty).toEqual(
          written.reduce<readonly ByteRange[]>(addRange, []),
        );
      }),
    );
  });
});

describe("setField", () => {
  const word = fc.string({ unit: "grapheme-ascii", maxLength: 100 });
  const fixture = fc.record({
    littleEndian: fc.boolean(),
    entries: fc.tuple(
      fc.record({ tag: fc.constant(0x010f), value: word }),
      fc.record({ tag: fc.constant(0x0110), value: word }),
      fc.record({ tag: fc.constant(0x0112), value: fc.nat(0xffff) }),
    ),
  });
  const edit = fc.oneof(
    fc.record({ id: fc.constantFrom("make", "model"), value: word }),
    fc.record({ id: fc.constant("orientation"), value: fc.nat(0xffff) }),
  );

  const open = (bytes: Uint8Array) => {
    const view = new FileDataView(createMemoryStore(bytes));
    view.setAnalysis(analyzeTiff(view));
    return view;
  };

  it("keeps every field readable, whatever is typed in whatever order", async () => {
    await fc.assert(
      fc.property(fixture, fc.array(edit), (tiff, edits) => {
        const original = buildTiff(tiff);
        const view = open(original);
        const [make, model, orientation] = tiff.entries;
        const expected: Record<string, unknown> = {
          make: make.value,
          model: model.value,
          orientation: orientation.value,
        };
        for (const { id, value } of edits) {
          expect(["ok", "relocated"]).toContain(view.setField(id, value)._tag);
          expected[id] = value;
        }
        const values = () =>
          Object.fromEntries(
            Object.keys(expected).map((id) => [id, view.getField(id)]),
          );
        expect(values()).toEqual(expected);

        // The map followed the moves: it says what the file itself says.
        const { analysis } = view;
        view.setAnalysis(analyzeTiff(view));
        expect(values()).toEqual(expected);
        expect(view.analysis!.fields).toEqual(analysis!.fields);

        // A save that copies the dirty ranges gives the same file.
        const saved = new Uint8Array(view.byteLength);
        saved.set(original.subarray(0, saved.length));
        for (const { start, end } of view.dirty) {
          saved.set(view.getBytes(start, end - start), start);
        }
        expect(saved).toEqual(contents(view));
      }),
    );
  });

  it("moves bytes on disk as `applyRelocation` does in memory", async () => {
    await fc.assert(
      fc.property(fixture, word, (tiff, more) => {
        const bytes = buildTiff(tiff);
        const view = open(bytes);
        const longer = `${tiff.entries[0].value}${more}!`;
        const result = view.setField("make", longer);
        if (result._tag !== "relocated") return;
        expect(contents(view)).toEqual(
          applyRelocation(new DataView(bytes.buffer), result.relocated),
        );
      }),
    );
  });

  it("leaves the file alone when it refuses", () => {
    const tiff = buildTiff({
      littleEndian: true,
      entries: [{ tag: 0x0112, value: 1 }],
    });
    const view = open(tiff);
    expect(view.setField("orientation", 1.5)._tag).toBe("outOfRange");
    expect(view.setField("nope", 1)._tag).toBe("unknownField");
    expect(view.getField("nope")).toBeNull();
    expect(contents(view)).toEqual(tiff);
    expect(view.dirty).toEqual([]);
    view.setAnalysis(null);
    expect(() => view.setField("orientation", 1)).toThrow("no analysis");
  });
});
