import { describe, expect, it } from "vitest";
import { drawnPipelines } from "../../testings/drawn-pipelines";
import { glslOf } from "./glsl";

/** What every device with WebGL 2 has: vectors of uniforms, and textures. */
const LeastVectors = 224;
const LeastTextures = 16;

const numbersIn = (code: string, pattern: RegExp) =>
  Array.from(code.matchAll(pattern), ([, number]) => Number(number));

/** That they compile and draw is checked in a browser, by Fade's e2e tests. */
describe("glslOf", () => {
  it.each(drawnPipelines())("writes the shaders of %s", (_, descriptor) => {
    const { vertex, fragment, bounds } = glslOf(descriptor);
    for (const code of [vertex, fragment]) {
      expect(code).toMatch(/^#version 300 es\n/);
      expect(code).not.toContain("// bound");
      const vectors = numbersIn(code, /uniform uvec4 \w+\[(\d+)\]/g);
      const all = vectors.reduce((sum, count) => sum + count, 0);
      expect(all).toBeLessThanOrEqual(LeastVectors);
      const textures = [...code.matchAll(/uniform u?sampler/g)];
      expect(textures.length).toBeLessThanOrEqual(LeastTextures);
    }
    for (const { name, key, layout } of bounds) {
      expect(vertex + fragment).toMatch(new RegExp(`uniform \\w+ ${name}\\b`));
      expect(layout.entries).toHaveProperty(key);
    }
  });
});
