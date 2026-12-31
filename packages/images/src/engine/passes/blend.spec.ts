import type { BlendMode } from "../graph/graph";
import * as fc from "fast-check";
import tgpu, { d } from "typegpu";
import { describe, expect, it } from "vitest";
import { anyColor } from "../../testings/plugin";
import { BlendModes } from "../graph/graph";
import { blendAt, blendFragment, blendIn } from "./blend";

type Color = readonly [number, number, number];

/** What the shader makes of a pixel, a branch at a time. */
function blendAll(
  mode: BlendMode,
  opacity: number,
  source: Color,
  branches: readonly Color[],
): number[] {
  // The first is given what must not matter to it.
  let blended = d.vec3f(9, 9, 9);
  branches.forEach((branch, index) => {
    const blend = blendAt(mode, opacity, index, branches.length);
    blended = blendIn(blend, d.vec3f(...source), blended, d.vec3f(...branch));
  });
  return [...blended];
}

const near = (actual: readonly number[], expected: readonly number[]) =>
  actual.forEach((value, i) => expect(value).toBeCloseTo(expected[i]!, 4));

const mode = fc.constantFrom(...BlendModes);
const branches = fc.array(anyColor, { minLength: 1, maxLength: 4 });
const opacity = fc.constantFrom(0, 0.3, 1);

describe("blendIn", () => {
  it("does not depend on the order of the branches", async () => {
    const shuffled = branches.chain((list) =>
      fc.tuple(
        fc.constant(list),
        fc.shuffledSubarray(list, { minLength: list.length }),
      ),
    );
    await fc.assert(
      fc.property(
        ...[mode, opacity, anyColor, shuffled],
        (how, amount, source, [list, other]) => {
          near(
            blendAll(how, amount, source, list),
            blendAll(how, amount, source, other),
          );
        },
      ),
    );
  });

  it("leaves the picture alone when no branch changes it, or at no opacity", async () => {
    await fc.assert(
      fc.property(mode, anyColor, branches, (how, source, list) => {
        near(
          blendAll(
            how,
            1,
            source,
            list.map(() => source),
          ),
          source,
        );
        near(blendAll(how, 0, source, list), source);
      }),
    );
  });

  it("is what its mode says", async () => {
    await fc.assert(
      fc.property(anyColor, branches, (source, list) => {
        const each = (of: (values: number[], before: number) => number) =>
          source.map((before, i) =>
            of(
              list.map((color) => color[i]!),
              before,
            ),
          );
        const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
        const all = (how: BlendMode) => blendAll(how, 1, source, list);
        near(
          all("add"),
          each((v, s) => s + sum(v.map((value) => value - s))),
        );
        near(
          all("mix"),
          each((v) => sum(v) / v.length),
        );
        near(
          all("lighten"),
          each((v) => Math.max(...v)),
        );
        near(
          all("darken"),
          each((v) => Math.min(...v)),
        );
      }),
    );
  });

  it("compiles for the graphics card", () => {
    expect(tgpu.resolve([blendFragment])).toContain("fn blendIn");
  });
});
