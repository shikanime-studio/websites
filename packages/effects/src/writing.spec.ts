import { std } from "typegpu";
import { expect, it } from "vitest";
import { compile } from "./sealed/compile";
import { EffectWriting, ShaderFunctions } from "./writing";

/** An effect that uses each function, on numbers. */
const using = (name: string, count: number) => `
import { d, PhotoEffect, std } from "fade";
export default PhotoEffect.make({
  id: "mine",
  label: "Mine",
  sliders: { a: { label: "A", default: 0, min: 0, max: 1, step: 0.1 } },
  reach: 0,
  pixel: ({ sliders, read }) => (at) => {
    "use gpu";
    return read(at).mul(std.${name}(${Array.from({ length: count }, () => "sliders.a").join(", ")}));
  },
});`;

const OfVectors: readonly string[] = ["dot", "normalize"];

it("names only functions of shaders that there are", () => {
  for (const name of ShaderFunctions) {
    expect(std).toHaveProperty(name);
    if (OfVectors.includes(name)) continue;
    const works = [1, 2, 3].some(
      (count) => !("problem" in compile(using(name, count))),
    );
    expect(works, name).toBe(true);
  }
});

it("shows an effect that works", () => {
  const example = EffectWriting.slice(EffectWriting.indexOf("import { d,"));
  expect(compile(example)).not.toHaveProperty("problem");
});
