import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { withFixedShapes } from "./fixed-shapes";

interface Tensor {
  readonly shape: readonly number[];
  /** With -1 where the size is open. Some models do not have it. */
  readonly signature: readonly number[] | null;
}

/** Writes a model that has nothing but the shapes of its tensors. */
function modelOf(graphs: ReadonlyArray<readonly Tensor[]>) {
  /** Of 4 bytes each. The first says where the model is. */
  const words: number[] = [0];
  /** Writes something at the end, and answers with where it is. */
  type Write = () => number;
  /** What points at other things comes first, as it only points forward. */
  const pointTo = (items: readonly Write[]) => {
    const from = words.length;
    words.push(...items.map(() => 0));
    items.forEach((write, i) => {
      words[from + i] = (write() - from - i) * 4;
    });
  };
  const numbers =
    (values: readonly number[]): Write =>
    () =>
      words.push(values.length, ...values) - values.length - 1;
  const vector =
    (items: readonly Write[]): Write =>
    () => {
      const start = words.push(items.length) - 1;
      pointTo(items);
      return start;
    };
  const table =
    (fields: ReadonlyArray<readonly [number, Write]>): Write =>
    () => {
      const count = Math.max(...fields.map(([field]) => field)) + 1;
      const offsets = Array.from(
        { length: count + (count % 2) },
        (_, field) => {
          const index = fields.findIndex(([one]) => one === field);
          return index < 0 ? 0 : 4 * (index + 1);
        },
      );
      const size = 4 * (fields.length + 1);
      const list = [4 + 2 * offsets.length, size, ...offsets];
      const pairs = list.length / 2;
      for (let i = 0; i < pairs; i++) {
        words.push(list[2 * i]! | (list[2 * i + 1]! << 16));
      }
      const start = words.push(4 * pairs) - 1;
      pointTo(fields.map(([, write]) => write));
      return start;
    };

  const signatures: Array<{ start: number; shape: readonly number[] }> = [];
  const tensorOf = ({ shape, signature }: Tensor): Write => {
    if (!signature) return table([[0, numbers(shape)]]);
    const write = numbers(signature);
    const kept: Write = () => {
      const at = write();
      signatures.push({ start: at + 1, shape });
      return at;
    };
    return table([
      [0, numbers(shape)],
      [7, kept],
    ]);
  };
  words[0] =
    4 *
    table([
      [
        2,
        vector(
          graphs.map((tensors) => table([[0, vector(tensors.map(tensorOf))]])),
        ),
      ],
    ])();
  return { bytes: new Uint8Array(Int32Array.from(words).buffer), signatures };
}

const tensor: fc.Arbitrary<Tensor> = fc
  .array(
    fc.record({ size: fc.integer({ min: 1, max: 999 }), open: fc.boolean() }),
    { maxLength: 5 },
  )
  .chain((sizes) =>
    fc.record({
      shape: fc.constant(sizes.map(({ size }) => size)),
      signature: fc.constantFrom(
        null,
        sizes.map(({ size, open }) => (open ? -1 : size)),
      ),
    }),
  );
const model = fc
  .array(fc.array(tensor, { maxLength: 5 }), { maxLength: 3 })
  .map(modelOf);

describe("withFixedShapes", () => {
  it("gives every open size the usual one, and changes nothing else", async () => {
    await fc.assert(
      fc.property(model, ({ bytes, signatures }) => {
        const before = Uint8Array.from(bytes);
        const after = new Int32Array(withFixedShapes(bytes).buffer);
        expect(bytes).toEqual(before);
        const wanted = new Int32Array(before.buffer);
        for (const { start, shape } of signatures) {
          wanted.set(shape, start);
        }
        expect(after).toEqual(wanted);
      }),
    );
  });
});
