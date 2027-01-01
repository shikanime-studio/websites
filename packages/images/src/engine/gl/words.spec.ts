import * as fc from "fast-check";
import { d, writeToArrayBuffer } from "typegpu";
import { describe, expect, it } from "vitest";
import { strideOf, TexelBytes, valueAt } from "./words";

const anyFraction = fc.float({ noNaN: true, noDefaultInfinity: true });
const anyWhole = fc.nat();

/** Types that buffers hold, each with the numbers of a value of it. */
const anyField = fc.oneof(
  fc.record({ type: fc.constant(d.f32), numbers: fc.tuple(anyFraction) }),
  fc.record({ type: fc.constant(d.u32), numbers: fc.tuple(anyWhole) }),
  fc.record({ type: fc.constant(d.i32), numbers: fc.tuple(fc.integer()) }),
  fc.record({
    type: fc.constant(d.vec2f),
    numbers: fc.tuple(anyFraction, anyFraction),
  }),
  fc.record({
    type: fc.constant(d.vec3f),
    numbers: fc.tuple(anyFraction, anyFraction, anyFraction),
  }),
  fc.record({
    type: fc.constant(d.vec4u),
    numbers: fc.tuple(anyWhole, anyWhole, anyWhole, anyWhole),
  }),
);
const anyFields = fc.array(anyField, { minLength: 1, maxLength: 8 });
type Field = typeof anyField extends fc.Arbitrary<infer A> ? A : never;

const valueOf = ({ type, numbers }: Field): unknown =>
  numbers.length === 1
    ? numbers[0]
    : (type as unknown as (...all: number[]) => unknown)(...numbers);

const named = <A>(all: readonly A[]) =>
  Object.fromEntries(all.map((one, i) => [`field${i}`, one] as const));

/** The words that a shader reads for a value, in order. */
const wordsRead = (glsl: string) =>
  [
    ...glsl.matchAll(/(uintBitsToFloat|u?vec\d|u?int)?\(?t(\d+)\.(\w+)/g),
  ].flatMap(([, make, texel, channels = ""]) =>
    Array.from(channels, (channel) => ({
      isFraction: make === "uintBitsToFloat",
      word: Number(texel) * 4 + "xyzw".indexOf(channel),
    })),
  );

const writing = {
  texelAt: (texel: string) => `t${texel}`,
  nameOf: () => "Struct",
};

describe("valueAt", () => {
  it("reads back what was written, also within a list", async () => {
    await fc.assert(
      fc.property(
        anyFields,
        fc.integer({ min: 1, max: 3 }),
        (fields, count) => {
          const struct = d.struct(named(fields.map(({ type }) => type)));
          const list = d.arrayOf(struct, count);
          const value = named(fields.map(valueOf));
          const size = Math.ceil(d.sizeOf(list) / TexelBytes) * TexelBytes;
          const held = new ArrayBuffer(size);
          const all = Array.from({ length: count }, () => value);
          writeToArrayBuffer(held, list, all as never);

          const view = new DataView(held);
          const glsl = valueAt(list, { at: "", words: 0 }, writing);
          const read = wordsRead(glsl).map(({ isFraction, word }) =>
            isFraction
              ? view.getFloat32(word * 4, true)
              : view.getInt32(word * 4, true),
          );
          expect(read).toEqual(
            Array.from({ length: count }, () =>
              fields.flatMap(({ numbers }): number[] => [...numbers]),
            ).flat(),
          );
        },
      ),
    );
  });
});

describe("strideOf", () => {
  it("is what each further element adds to a list", async () => {
    await fc.assert(
      fc.property(anyFields, fc.nat(9), (fields, count) => {
        const struct = d.struct(named(fields.map(({ type }) => type)));
        const sizeWith = (length: number) =>
          d.sizeOf(d.arrayOf(struct, length));
        const added = sizeWith(count + 2) - sizeWith(count + 1);
        expect(strideOf(struct) * 4).toBe(added);
      }),
    );
  });
});
