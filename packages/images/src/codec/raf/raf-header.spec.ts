import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { validate } from "../analysis";
import { apply, Mutation, plan, Plan } from "../mutate";
import { analyzeRafHeader } from "./raf-header";

const Size = 256;
const Parts = [
  ["jpegImage", 84],
  ["cfaHeader", 92],
  ["cfa", 100],
] as const;

const part = fc
  .nat(Size)
  .chain((start) => fc.tuple(fc.constant(start), fc.nat(Size - start)));

const header = fc.tuple(part, part, part).map((parts) => {
  const view = new DataView(new ArrayBuffer(Size));
  parts.forEach(([start, length], i) => {
    view.setUint32(Parts[i]![1], start);
    view.setUint32(Parts[i]![1] + 4, length);
  });
  return { view, parts };
});

describe("analyzeRafHeader", () => {
  it("maps each part to where the header says it is", async () => {
    await fc.assert(
      fc.property(header, ({ view, parts }) => {
        const analysis = analyzeRafHeader(view);
        expect(validate(analysis)).toEqual([]);
        expect(
          analysis.segments.map(({ start, length }) => [start, length]),
        ).toEqual(parts);
      }),
    );
  });

  it("names the numbers it read, so that a write changes the map", async () => {
    const change = fc.record({
      part: fc.constantFrom(0, 1, 2),
      value: fc.nat(0xffffffff),
    });
    await fc.assert(
      fc.property(header, change, ({ view }, { part: index, value }) => {
        const id = `${Parts[index]![0]}Length`;
        const result = plan(
          analyzeRafHeader(view),
          Mutation.number({ id, value }),
        );
        if (!Plan.$is("ok")(result)) throw new Error(result._tag);
        apply(view, result.planned);
        expect(analyzeRafHeader(view).segments[index]!.length).toBe(value);
      }),
    );
  });
});
