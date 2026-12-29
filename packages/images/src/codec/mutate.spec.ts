import type { Analysis, Field, FieldKind } from "./analysis";
import type { Planned, Relocated } from "./mutate";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { fieldWidth, validate } from "./analysis";
import {
  apply,
  applyRelocation,
  decodeField,
  Mutation,
  plan,
  Plan,
  read,
} from "./mutate";

const Ranges = {
  u8: [0, 0xff],
  u16: [0, 0xffff],
  u32: [0, 0xffffffff],
  i32: [-0x80000000, 0x7fffffff],
} as const satisfies Partial<Record<FieldKind, readonly [number, number]>>;

const endian = fc.constantFrom("le", "be");
const encode = (text: string) => new TextEncoder().encode(text);
/** Any text but the NUL that ends one. */
const text = fc
  .string({ unit: "binary", maxLength: 24 })
  .filter((value) => !value.includes("\0"));

/** A file of arbitrary bytes with one field in the middle of it. */
const Size = 64;
const file = fc.uint8Array({ minLength: Size, maxLength: Size });
const describeField = (field: Omit<Field, "id">): Analysis => ({
  ...{ format: "raf", byteLength: Size, endian: field.endian },
  fields: new Map([["v", { id: "v", ...field }]]),
  segments: [],
});

const viewOf = (bytes: Uint8Array) =>
  new DataView(new Uint8Array(bytes).buffer);
const bytesOf = (view: DataView) => new Uint8Array(view.buffer);

function planned(result: Plan): Planned {
  if (!Plan.$is("ok")(result)) throw new Error(`Not in place: ${result._tag}`);
  return result.planned;
}

function relocated(result: Plan): Relocated {
  if (!Plan.$is("relocated")(result)) throw new Error(`Stayed: ${result._tag}`);
  return result.relocated;
}

describe("a number", () => {
  const field = fc.record({
    kind: fc.constantFrom(...(Object.keys(Ranges) as (keyof typeof Ranges)[])),
    endian,
    offset: fc.nat(Size - 4),
  });

  it("is read back, and no other byte changes", async () => {
    const written = field.chain((f) => {
      const [min, max] = Ranges[f.kind];
      return fc.record({ f: fc.constant(f), value: fc.integer({ min, max }) });
    });
    await fc.assert(
      fc.property(file, written, (bytes, { f, value }) => {
        const reserved = fieldWidth(f.kind);
        const analysis = describeField({ ...f, reserved });
        const view = viewOf(bytes);
        const result = planned(
          plan(analysis, Mutation.number({ id: "v", value })),
        );
        expect(result.analysis).toBe(analysis);
        expect(apply(view, result)).toBe(view);
        expect(read(view, analysis, "v")).toBe(value);

        const restored = bytesOf(view);
        restored.set(bytes.subarray(f.offset, f.offset + reserved), f.offset);
        expect(restored).toEqual(bytes);
      }),
    );
  });

  it("is refused exactly when its kind cannot hold it", async () => {
    const value = fc.oneof(
      fc.integer(),
      fc.double(),
      fc.constantFrom(-1, 0xff, 0x100, 0xffff, 0x10000, 2 ** 32 - 1, 2 ** 32),
      fc.constantFrom(-(2 ** 31), -(2 ** 31) - 1, 2 ** 31 - 1, 2 ** 31),
    );
    await fc.assert(
      fc.property(field, value, (f, v) => {
        const analysis = describeField({ ...f, reserved: 4 });
        const [min, max] = Ranges[f.kind];
        const fits = Number.isInteger(v) && v >= min && v <= max;
        expect(
          plan(analysis, Mutation.number({ id: "v", value: v }))._tag,
        ).toBe(fits ? "ok" : "outOfRange");
      }),
      { numRuns: 500 },
    );
  });
});

describe("text", () => {
  it("stays in place exactly when it fits with its NUL, and is read back", async () => {
    await fc.assert(
      fc.property(file, text, fc.nat(32), (bytes, value, reserved) => {
        const offset = 8;
        const analysis = describeField({
          ...{ kind: "ascii", endian: "be", offset, reserved },
        });
        const required = encode(value).length + 1;
        const result = plan(analysis, Mutation.ascii({ id: "v", value }));
        if (required > reserved) {
          // No segment to grow in, and nothing is ever cut short.
          expect(result).toEqual(Plan.needsRelocation({ id: "v", required }));
          return;
        }
        const view = apply(viewOf(bytes), planned(result));
        expect(read(view, analysis, "v")).toBe(value);
        const after = bytesOf(view);
        expect(after.subarray(0, offset)).toEqual(bytes.subarray(0, offset));
        expect(after.subarray(offset + reserved)).toEqual(
          bytes.subarray(offset + reserved),
        );
      }),
      // Decoders drop this character by default.
      { examples: [[new Uint8Array(Size), "\uFEFFab", 8]] },
    );
  });

  it("is read to its end when no NUL ends it", () => {
    const bytes = encode("ABCD");
    const field = { id: "v", kind: "ascii", offset: 0, reserved: 4 } as const;
    expect(decodeField(bytes, { ...field, endian: "be" })).toBe("ABCD");
  });
});

describe("text that outgrows its place", () => {
  /** A length, a segment holding two texts, then a field that must not move away. */
  const Start = 8;
  const layout = (
    first: string,
    second: string,
    hasReference: boolean,
  ): { bytes: Uint8Array; analysis: Analysis } => {
    const firstBytes = encode(`${first}\0`);
    const secondBytes = encode(`${second}\0`);
    // Entries of 8 bytes, a count and a pointer, come before the values.
    const firstAt = Start + 16;
    const secondAt = firstAt + firstBytes.length;
    const end = secondAt + secondBytes.length;
    const bytes = new Uint8Array(end + 8);
    const view = new DataView(bytes.buffer);
    view.setUint16(0, end - Start);
    bytes.set(firstBytes, firstAt);
    bytes.set(secondBytes, secondAt);
    view.setUint32(end + 4, 0x11223344);
    const value = (id: string, offset: number, reserved: number, i: number) => {
      const countAt = Start + i * 8;
      view.setUint32(countAt, reserved);
      view.setUint32(countAt + 4, offset - Start);
      const reference = { base: Start, countAt, pointerAt: countAt + 4 };
      const field: Field = {
        ...{ id, kind: "ascii", endian: "be", segment: "s", offset, reserved },
        ...(hasReference && { reference }),
      };
      return [id, field] as const;
    };
    const number = (id: string, kind: "u16" | "u32", offset: number) => {
      const reserved = fieldWidth(kind);
      return [id, { id, kind, offset, reserved, endian: "be" }] as const;
    };
    const fields: Array<readonly [string, Field]> = [
      number("length", "u16", 0),
      value("first", firstAt, firstBytes.length, 0),
      value("second", secondAt, secondBytes.length, 1),
      number("after", "u32", end + 4),
    ];
    const segment = { id: "s", start: Start, length: end - Start };
    return {
      bytes,
      analysis: {
        ...{ format: "jpeg", byteLength: bytes.length, endian: "be" },
        fields: new Map(fields),
        segments: [{ ...segment, lengthField: "length", growable: true }],
      },
    };
  };

  it("moves, and every field still says what it said", async () => {
    await fc.assert(
      fc.property(
        text,
        text,
        fc.string({ unit: "grapheme-ascii", minLength: 1, maxLength: 200 }),
        fc.boolean(),
        fc.constantFrom("first", "second"),
        (first, second, more, hasReference, id) => {
          const { bytes, analysis } = layout(first, second, hasReference);
          const value = (id === "first" ? first : second) + more;
          const result = relocated(
            plan(analysis, Mutation.ascii({ id, value })),
          );
          const out = applyRelocation(viewOf(bytes), result);
          const view = new DataView(out.buffer as ArrayBuffer);
          const moved = result.analysis;

          expect(validate(moved)).toEqual([]);
          expect(out).toHaveLength(moved.byteLength);
          const says = (name: string) => read(view, moved, name);
          expect(says("first")).toBe(id === "first" ? value : first);
          expect(says("second")).toBe(id === "second" ? value : second);
          expect(says("after")).toBe(0x11223344);
          expect(says("length")).toBe(moved.segments[0]!.length);
          if (!hasReference) return;
          // The entry leads to the value without the map.
          const { offset, reserved, reference } = moved.fields.get(id)!;
          const { base, countAt, pointerAt } = reference!;
          expect(base + view.getUint32(pointerAt)).toBe(offset);
          expect(view.getUint32(countAt)).toBe(reserved);
          expect((offset - base) % 2).toBe(0);
        },
      ),
    );
  });

  it("stays when nothing may grow, or when the length has no room for it", () => {
    const { analysis } = layout("ab", "cd", true);
    const [segment] = analysis.segments;
    const fixed = { ...analysis, segments: [{ ...segment!, growable: false }] };
    const grow = (target: Analysis, value: string) =>
      plan(target, Mutation.ascii({ id: "first", value }))._tag;
    expect(grow(fixed, "longer")).toBe("needsRelocation");
    expect(grow(analysis, "x".repeat(0x10000))).toBe("needsRelocation");
  });
});

describe("plan", () => {
  const analysis = describeField({
    ...{ kind: "u32", offset: 4, reserved: 4, endian: "be" },
  });
  const words = describeField({
    ...{ kind: "ascii", offset: 4, reserved: 4, endian: "be" },
  });
  const number = (id: string) => Mutation.number({ id, value: 7 });

  it("refuses an unknown field, the wrong kind of value, and an unsound map", () => {
    expect(plan(analysis, number("nope"))).toEqual(
      Plan.unknownField({ id: "nope" }),
    );
    expect(plan(words, number("v"))).toEqual(
      Plan.kindMismatch({ id: "v", expected: "ascii", got: "number" }),
    );
    expect(plan(analysis, Mutation.ascii({ id: "v", value: "ab" }))).toEqual(
      Plan.kindMismatch({ id: "v", expected: "u32", got: "ascii" }),
    );
    expect(plan({ ...analysis, byteLength: 6 }, number("v"))._tag).toBe(
      "invalidAnalysis",
    );
    expect(read(viewOf(new Uint8Array(Size)), analysis, "nope")).toBeNull();
  });
});

describe("apply", () => {
  it("writes everything or nothing", async () => {
    const write = fc.record({
      offset: fc.nat(Size + 4),
      bytes: fc.uint8Array({ minLength: 1, maxLength: 8 }),
    });
    const analysis = describeField({
      ...{ kind: "u8", offset: 0, reserved: 1, endian: "be" },
    });
    await fc.assert(
      fc.property(file, fc.array(write, { maxLength: 6 }), (bytes, writes) => {
        const view = viewOf(bytes);
        const fits = writes.every((w) => w.offset + w.bytes.length <= Size);
        if (!fits) {
          expect(() => apply(view, { analysis, writes })).toThrow(RangeError);
          expect(bytesOf(view)).toEqual(bytes);
          return;
        }
        apply(view, { analysis, writes });
        const expected = new Uint8Array(bytes);
        for (const w of writes) expected.set(w.bytes, w.offset);
        expect(bytesOf(view)).toEqual(expected);
      }),
    );
  });
});
