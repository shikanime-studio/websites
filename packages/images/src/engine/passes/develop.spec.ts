import * as fc from "fast-check";
import tgpu, { d } from "typegpu";
import { describe, expect, it } from "vitest";
import { defineColorPlugin } from "../plugin";
import { builtinPlugins } from "../plugins";
import { asKept, createDevelopShaders } from "./develop";

const compile = (plugins: Parameters<typeof createDevelopShaders>[0]) => {
  const { develop, composite, reveal } = createDevelopShaders(plugins);
  return tgpu.resolve([develop, composite, reveal]);
};

describe("asKept", () => {
  const value = fc.float({ min: -8, max: 64, noNaN: true });

  it("changes a color little, and nothing the second time", async () => {
    await fc.assert(
      fc.property(value, value, value, (r, g, b) => {
        const once = asKept(d.vec3f(r, g, b));
        const twice = asKept(once);
        for (const [axis, before] of [r, g, b].entries()) {
          expect(twice[axis]).toBe(once[axis]);
          const step = Math.max(Math.abs(before), 2 ** -14) * 2 ** -10;
          expect(Math.abs(once[axis]! - before)).toBeLessThanOrEqual(step);
        }
      }),
    );
  });
});

describe("createDevelopShaders", () => {
  it("calls every color plugin it is given, in one pass, and no other", async () => {
    await fc.assert(
      fc.property(fc.shuffledSubarray([...builtinPlugins]), (plugins) => {
        const wgsl = compile(plugins);
        expect(wgsl.match(/fn develop\w*\(/g)).toHaveLength(1);
        for (const plugin of builtinPlugins) {
          const isCalled = wgsl.includes(`(*overlay).${plugin.id},`);
          const isGiven = plugins.includes(plugin);
          expect(isCalled).toBe(isGiven && plugin.kind === "color");
        }
      }),
      { numRuns: 20 },
    );
  });

  it("runs only the color plugins that an overlay uses", async () => {
    const colors = builtinPlugins.filter(({ kind }) => kind === "color");
    await fc.assert(
      fc.property(
        fc.shuffledSubarray(colors),
        fc.shuffledSubarray(colors),
        (used, idle) => {
          const { colorPlugins, usedIn } = createDevelopShaders(builtinPlugins);
          const defaults = (plugin: (typeof colors)[number]) =>
            Object.fromEntries(
              Object.entries(plugin.params).map(([id, one]) => [
                id,
                one.default,
              ]),
            );
          const modules = Object.fromEntries([
            ...idle.map((plugin) => [plugin.id, defaults(plugin)] as const),
            ...used.map((plugin) => {
              const values = defaults(plugin);
              const [id = ""] = Object.keys(values);
              return [plugin.id, { ...values, [id]: values[id]! + 1 }] as const;
            }),
          ]);
          const bits = usedIn({ modules });
          colorPlugins.forEach((plugin, i) => {
            expect(((bits >>> i) & 1) === 1).toBe(used.includes(plugin));
          });
        },
      ),
      { numRuns: 20 },
    );
  });

  it("compiles the plugins of an app with the built-in ones", () => {
    const strength = {
      label: "Strength",
      default: 0,
      min: 0,
      max: 1,
      step: 0.01,
    };
    const invert = defineColorPlugin({
      id: "invert",
      label: "Invert",
      params: { strength },
      apply: (source, params) => {
        "use gpu";
        return source.mul(1 - params.strength * 2).add(params.strength);
      },
    });
    const wgsl = compile([...builtinPlugins, invert]);
    expect(wgsl).toContain("(*overlay).light");
    expect(wgsl).toContain("(*overlay).invert");
  });
});
