import type { Mask, Overlay } from "./overlay";
import type { ColorPlugin, ModuleSettings } from "./plugin";
import tgpu, { d } from "typegpu";
import { describe, expect, it } from "vitest";
import { createDevelopShaders } from "./develop";
import { scaleHistogram } from "./histogram";
import { coverageAt, toCoverage } from "./overlay";
import { fitSize, planSteps } from "./plan";
import { checkPlugins, defineColorPlugin, paramValues } from "./plugin";
import { builtinPlugins, color, colorTone, light } from "./plugins";

const at = { uv: d.vec2f(0.5), size: d.vec2f(300, 200) };

function run(
  plugin: (typeof builtinPlugins)[number],
  params: Record<string, number>,
  rgb: [number, number, number],
): number[] {
  const { apply } = plugin as ColorPlugin;
  const values = paramValues(plugin, { [plugin.id]: params });
  return [...apply(d.vec3f(...rgb), values, at)];
}

const overlay = (modules: ModuleSettings, opacity = 1): Overlay => ({
  modules,
  opacity,
  mask: { kind: "all" },
});

describe("color plugins", () => {
  it.each(builtinPlugins.filter(({ kind }) => kind === "color"))(
    "$id leaves the image alone by default",
    (plugin) => {
      const rgb: [number, number, number] = [0.7, 0.4, 0.2];
      run(plugin, {}, rgb).forEach((value, i) => {
        expect(value).toBeCloseTo(rgb[i]!, 5);
      });
    },
  );

  it("light moves only the part of the range it names", () => {
    const bright = [0.7, 0.7, 0.7] as [number, number, number];
    const dark = [0.2, 0.2, 0.2] as [number, number, number];
    expect(run(light, { highlights: -1 }, bright)[0]).toBeLessThan(0.7);
    expect(run(light, { highlights: -1 }, dark)[0]).toBeCloseTo(0.2, 5);
    expect(run(light, { shadows: 1 }, dark)[0]).toBeGreaterThan(0.2);
    expect(run(light, { shadows: 1 }, bright)[0]).toBeCloseTo(0.7, 5);
  });

  it("color removes all of it at -1, and warms toward red", () => {
    const [r, g, b] = run(color, { saturation: -1 }, [0.9, 0.3, 0.1]);
    expect(r).toBeCloseTo(g!, 5);
    expect(b).toBeCloseTo(g!, 5);
    const warm = run(color, { temperature: 1 }, [0.5, 0.5, 0.5]);
    expect(warm[0]).toBeGreaterThan(warm[2]!);
  });

  it("color tone tints shadows and leaves white alone", () => {
    const blue = { shadowsHue: 2 / 3, shadowsAmount: 1 };
    const dark = run(colorTone, blue, [0.1, 0.1, 0.1]);
    expect(dark[2]).toBeGreaterThan(dark[0]!);
    expect(run(colorTone, blue, [1, 1, 1])[2]).toBeCloseTo(1, 5);
  });
});

describe("masks", () => {
  const amount = (mask: Mask, x: number, y: number) =>
    coverageAt(toCoverage({ modules: {}, opacity: 1, mask }), {
      ...at,
      uv: d.vec2f(x, y),
    });

  it("linear fades from the top, radial from its center", () => {
    const base = { softness: 0.2, inverted: false };
    const linear: Mask = { kind: "linear", angle: 0, position: 0.5, ...base };
    expect(amount(linear, 0.5, 0)).toBeCloseTo(1);
    expect(amount(linear, 0.5, 0.5)).toBeCloseTo(0.5);
    expect(amount(linear, 0.5, 1)).toBeCloseTo(0);

    const radial: Mask = { kind: "radial", x: 0.5, y: 0.5, size: 0.3, ...base };
    expect(amount(radial, 0.5, 0.5)).toBeCloseTo(1);
    expect(amount(radial, 0.5, 0.9)).toBeCloseTo(0);
    expect(amount({ ...radial, inverted: true }, 0.5, 0.9)).toBeCloseTo(1);
    // A circle, though the frame is wider than it is high.
    expect(amount(radial, 0.5 + 0.25 / 1.5, 0.5)).toBeCloseTo(
      amount(radial, 0.5, 0.75),
      4,
    );
  });
});

describe("planSteps", () => {
  it("fuses neighbours, and splits where an effect needs the image", () => {
    const lit = overlay({ light: { exposure: 1 } });
    const sorted = overlay({
      light: { exposure: 1 },
      pixelSort: { length: 0.5 },
    });
    const steps = planSteps([lit, lit, sorted, lit], builtinPlugins);
    expect(steps).toMatchObject([
      { kind: "color", from: 0, to: 2 },
      { kind: "passes", index: 2, plugins: [{ id: "pixelSort" }] },
      { kind: "color", from: 3, to: 4 },
    ]);
  });

  it("skips what would change nothing, and modules it does not know", () => {
    const idle = [
      overlay({}),
      overlay({ light: { exposure: 0 } }),
      overlay({ light: { exposure: 1 } }, 0),
      overlay({ fromAnotherBuild: { strength: 1 } }),
    ];
    expect(planSteps(idle, builtinPlugins)).toEqual([]);
  });
});

describe("plugins of an app", () => {
  const strength = { label: "Strength", default: 0, min: 0, max: 1, step: 0.01 };
  const invert = defineColorPlugin({
    id: "invert",
    label: "Invert",
    params: { strength },
    apply: (source, params) => {
      "use gpu";
      return source.mul(1 - params.strength * 2).add(params.strength);
    },
  });

  it("are compiled into the color pass with the built-in ones", () => {
    const { develop, composite } = createDevelopShaders([
      ...builtinPlugins,
      invert,
    ]);
    const wgsl = tgpu.resolve([develop, composite]);
    expect(wgsl).toMatch(/\(\*overlay\)\.light/);
    expect(wgsl).toMatch(/\(\*overlay\)\.invert/);
    expect(wgsl).not.toMatch(/\(\*overlay\)\.pixelSort/);
  });

  it("are refused when they could not work", () => {
    expect(() => checkPlugins([light, light])).toThrow("Two plugins");
    expect(() => checkPlugins([{ ...invert, id: "a b" }])).toThrow("a b");
    expect(() => checkPlugins([{ ...invert, params: {} }])).toThrow(
      "no parameters",
    );
  });
});

it("fits a photo in a frame without enlarging it", () => {
  expect(fitSize(6000, 4000, 1500)).toEqual({ width: 1500, height: 1000 });
  expect(fitSize(300, 200, 1500)).toEqual({ width: 300, height: 200 });
  expect(fitSize(9000, 2, 100)).toEqual({ width: 100, height: 1 });
});

it("scales a histogram to its most frequent level", () => {
  const counts = Array.from<number>({ length: 768 }).fill(0);
  counts[0] = 5;
  counts[256 + 255] = 20;
  const { r, g, b } = scaleHistogram(counts);
  expect(r[0]).toBe(25);
  expect(g[255]).toBe(100);
  expect(b).toHaveLength(256);
});
