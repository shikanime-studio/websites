import type { Slider } from "../slider";
import type { Answer } from "./answer";
import { EffectDeclarationSchema, ParamName } from "@shikanime-studio/images";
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
