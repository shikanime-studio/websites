import type { Slider } from "../slider";
import type { Answer } from "./answer";
import {
  EffectDeclarationSchema,
  MostPictures,
  ParamName,
} from "@shikanime-studio/images";
import { anyPassesPlan } from "@shikanime-studio/images/testings/added-effect";
import { Schema } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { effectExamples } from "../examples";
import { compile } from "./compile";

const slider: Slider = { label: "A", default: 0, min: 0, max: 1, step: 0.1 };

/** An effect with these sliders, and this for its pixel function. */
const written = (
  names: readonly string[],
  pixel = `({ sliders, read }) => (at: d.v2f): d.v3f => {
    "use gpu";
    return read(at).mul(${names.map((name) => `sliders.${name}`).join(" + ")});
  }`,
) => `import { d, PhotoEffect, std } from "fade";
interface Unused { readonly one: number }
export default PhotoEffect.make({
  id: "mine",
  label: "Mine",
  sliders: ${JSON.stringify(Object.fromEntries(names.map((name) => [name, slider])))},
  pixel: ${pixel},
});
`;

const names = fc.uniqueArray(
  fc.oneof(
    // Words of shaders are fine names for sliders.
    fc.constantFrom("fn", "var", "let", "loop", "struct", "f32", "texture"),
    fc
      .stringMatching(/^[a-z][a-zA-Z0-9]{0,8}$/)
      .filter((name) => ParamName.test(name) && !(name in {})),
  ),
  { minLength: 1, maxLength: 5 },
);

function shaderIn(answer: Answer): string {
  if ("problem" in answer) throw new Error(JSON.stringify(answer.problem));
  return answer.code;
}

const problemIn = (answer: Answer) =>
  "problem" in answer ? answer.problem : undefined;

describe("compile", () => {
  it("makes a shader with a number for every slider, in their order", async () => {
    await fc.assert(
      fc.property(names, (sliders) => {
        const answer = compile(written(sliders));
        const code = shaderIn(answer);
        const [, fields] =
          /struct \w+ \{([^}]*)\}\s*@group\(0\) @binding\(1\)/.exec(code) ?? [];
        expect(fields?.match(/: f32/g)).toHaveLength(sliders.length);
        expect(answer.declaration).toMatchObject({ id: "mine" });
      }),
      { numRuns: 25 },
    );
  });

  it.each(Object.entries(effectExamples))("compiles %s", (id, source) => {
    const answer = compile(source);
    expect(shaderIn(answer)).toContain("@compute");
    const said = Schema.decodeUnknownSync(EffectDeclarationSchema)(
      answer.declaration,
    );
    expect(said.id).toBe(id);
  });

  it("makes a shader for every pass, and says which others each reads", async () => {
    const plan = anyPassesPlan.filter(({ passes }) => passes.length > 0);
    await fc.assert(
      fc.property(plan, (plan) => {
        const sum = (reads: readonly string[]) =>
          reads.reduce((sum, name) => `${sum}.add(passes.${name}(at))`, "ink");
        const passes = plan.passes.map(
          ({ name, times, reads }) => `${name}: {
            reach: 0,
            times: ${times},
            pixel: ({ read, passes, drawing }) => (at: d.v2f) => {
              "use gpu";
              const ink = d.vec4f(read(at), drawing.round);
              return ${sum(reads)};
            },
          }`,
        );
        const answer = compile(`import { d, PhotoEffect } from "fade";
          export default PhotoEffect.make({
            id: "mine", label: "Mine", sliders: ${JSON.stringify({ slider })},
            passes: { ${passes.join()} },
            pixel: ({ read, passes }) => (at) => {
              "use gpu";
              const ink = d.vec4f(read(at), 1);
              return ${sum(plan.reads)}.xyz;
            },
          });`);
        const inOrder = (reads: readonly string[]) =>
          plan.passes.map(({ name }) => name).filter((n) => reads.includes(n));
        expect(problemIn(answer)).toBeUndefined();
        expect(answer).toMatchObject({
          reads: inOrder(plan.reads),
          passes: plan.passes.map(({ name, reads }) => ({
            ...{ name, reads: inOrder(reads) },
            code: expect.stringContaining("@compute"),
          })),
        });
        // What it says is only what someone can write down.
        const said = plan.passes.map(({ name, times }) => [
          name,
          { reach: 0, times },
        ]);
        expect(answer.declaration).toMatchObject({
          passes: Object.fromEntries(said),
        });
      }),
      { numRuns: 20 },
    );
  });

  it("reads each picture from a place of its own, by its name", async () => {
    const id = fc.stringMatching(/^[0-9a-f]{32}$/);
    const pictures = fc.dictionary(
      names.map(([name]) => name!),
      id.map((id) => ({ id })),
      { minKeys: 1, maxKeys: MostPictures },
    );
    await fc.assert(
      fc.property(pictures, (pictures) => {
        const names = Object.keys(pictures);
        const answer = compile(`import { d, PhotoEffect } from "fade";
          export default PhotoEffect.make({
            id: "mine", label: "Mine", sliders: ${JSON.stringify({ slider })},
            pictures: ${JSON.stringify(pictures)},
            pixel: ({ pictures }) => (at) => {
              "use gpu";
              return d.vec3f()${names.map((name) => `.add(pictures.${name}(at).xyz)`).join("")};
            },
          });`);
        const code = shaderIn(answer);
        for (const name of names) {
          expect(code).toContain(`var picture_${name}: texture_2d<f32>`);
        }
        expect(answer.declaration).toMatchObject({ pictures });
      }),
      { numRuns: 25 },
    );
  });

  it("says in which line the text stops being TypeScript", async () => {
    await fc.assert(
      fc.property(fc.nat({ max: 40 }), fc.nat({ max: 20 }), (lines, spaces) => {
        const before = `${"\n".repeat(lines)}${" ".repeat(spaces)}`;
        expect(problemIn(compile(`${before}const = 1;`))).toMatchObject({
          kind: "syntax",
          line: lines + 1,
          column: spaces + 7,
        });
      }),
      { numRuns: 25 },
    );
  });

  it("makes a function of an effect of colors, which can have no passes", async () => {
    const color = `({ sliders }) => (color) => {
      "use gpu";
      return color.mul(1 + sliders.a);
    }`;
    const write = (more: string) =>
      `import { PhotoEffect } from "fade";
export default PhotoEffect.makeColor({
  id: "mine", label: "Mine", sliders: { a: ${JSON.stringify(slider)} },
  ${more} color: ${color} });`;
    const answer = compile(write(""));
    expect(shaderIn(answer)).toContain("@compute");
    expect(answer).toMatchObject({
      colors: expect.stringMatching(/^fn colors_main\(/m),
    });
    await fc.assert(
      fc.property(fc.constantFrom("passes", "pictures"), (more) => {
        const problem = problemIn(compile(write(`${more}: { one: {} },`)));
        expect(problem?.kind).toBe("shape");
      }),
    );
  });

  it("lets only an effect of colors have curves, over what there is", async () => {
    const write = (kind: "make" | "makeColor", axis: string) => {
      const points = [0, 1].map((at) => ({ slider: "a", at }));
      const line = { label: "Line", group: "Lines", axis, points };
      const body =
        kind === "make"
          ? `pixel: ({ read }) => (at) => { "use gpu"; return read(at); }`
          : `color: ({ curves }) => (color) => {
              "use gpu"; return color.mul(1 + curves.line(color.x)); }`;
      return `import { PhotoEffect } from "fade";
export default PhotoEffect.${kind}({
  id: "mine", label: "Mine", sliders: { a: ${JSON.stringify(slider)} },
  curves: { line: ${JSON.stringify(line)} }, ${body} });`;
    };
    const known = ["tone", "saturation", "hue"];
    for (const axis of known) {
      const answer = compile(write("makeColor", axis));
      expect(shaderIn(answer)).toMatch(/@binding\(4\) var<uniform>/);
      expect(answer).toMatchObject({
        colors: expect.stringContaining("levelsNow = levels;"),
      });
      expect(problemIn(compile(write("make", axis)))?.kind).toBe("shape");
    }
    const other = fc
      .stringMatching(/^[a-z]+$/)
      .filter((axis) => !known.includes(axis));
    await fc.assert(
      fc.property(other, (axis) => {
        const problem = problemIn(compile(write("makeColor", axis)));
        expect(problem?.kind).toBe("shape");
      }),
      { numRuns: 25 },
    );
  });

  it("only hands out what is for effects", async () => {
    const name = fc
      .stringMatching(/^[@a-z][a-z/:.-]{0,12}$/)
      .filter((module) => module !== "fade");
    await fc.assert(
      fc.property(name, (module) => {
        const source = `import * as it from "${module}"; export default it;`;
        expect(problemIn(compile(source))?.kind).toBe("import");
      }),
      { numRuns: 25 },
    );
  });

  it("answers with what an effect threw", async () => {
    await fc.assert(
      fc.property(fc.string(), (message) => {
        const source = `throw new Error(${JSON.stringify(message)});`;
        expect(problemIn(compile(source))).toEqual({ kind: "failed", message });
      }),
      { numRuns: 25 },
    );
  });

  it.each([
    ["shape", "nothing to draw", "export const a = 1;"],
    ["shape", "no pixel function", written(["a"], "3")],
    ["shape", "no shader", written(["a"], "() => 3")],
    [
      "shape",
      "a function that is not for the GPU",
      written(["a"], "({ read }) => (at) => read(at)"),
    ],
    [
      "shape",
      "a pass without a pixel function",
      written(["a"]).replace("pixel:", "passes: { one: {} }, pixel:"),
    ],
    [
      "shader",
      "what a shader does not have",
      written(["a"], `() => () => { "use gpu"; return Date.now(); }`),
    ],
  ])("finds a problem of kind %s in %s", (kind, _, source) => {
    const problem = problemIn(compile(source));
    expect(problem?.kind).toBe(kind);
    expect(problem?.message).not.toBe("");
  });
});
