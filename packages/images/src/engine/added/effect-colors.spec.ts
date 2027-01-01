import * as fc from "fast-check";
import tgpu from "typegpu";
import { describe, expect, it } from "vitest";
import { createDevelopShaders } from "../passes/develop";
import { builtinPlugins } from "../plugins";
import { namedApart } from "./effect-colors";

const name = fc
  .stringMatching(/^[a-z][a-z0-9]{1,8}$/)
  .filter((text) => !["fn", "let", "return", "vec3f", "f32"].includes(text));

describe("namedApart", () => {
  it("renames what the shader names, and nothing that only looks like it", async () => {
    await fc.assert(
      fc.property(
        fc.uniqueArray(name, { minLength: 3, maxLength: 3 }),
        ([one, other, field]) => {
          const write = (start: string) =>
            [
              `struct ${start}${one} {\n  ${field}: f32,\n}`,
              `var<private> ${start}now_: ${start}${one};`,
              `fn ${start}${other}(${field}: f32) -> f32 {`,
              `  return ${start}now_.${field} + ${start}now_.${one} + my${other};`,
              "}",
              `fn ${start}main_() -> f32 { return ${start}${other}(1f); }`,
            ].join("\n");
          expect(namedApart(write(""), "own_a_")).toBe(write("own_a_"));
        },
      ),
    );
  });
});

describe("the effects of colors", () => {
  it("are one shader, in which every name is there once", () => {
    const { develop } = createDevelopShaders(builtinPlugins);
    const code = tgpu.resolve([develop]);
    const named = Array.from(
      code.matchAll(/^(?:fn|struct|const|var(?:<[^>]*>)?) (\w+)/gmu),
      ([, name]) => name!,
    );
    expect(named).toContain("own_light_colors_main");
    expect(new Set(named).size).toBe(named.length);
  });
});
