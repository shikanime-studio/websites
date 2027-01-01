import type { RenderPlugin } from "../plugin";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { anyColor, anyLevel, applyPlugin } from "../../testings/plugin";
import { checkPlugins, compareStages, paramsOf, slidersOf } from "../plugin";
import { builtinPlugins } from "./index";
import * as made from "./made";

/** The rules every module follows, whatever it does. */
describe("builtinPlugins", () => {
  it("can be loaded together", () => {
    expect(() => checkPlugins(builtinPlugins)).not.toThrow();
  });

  it("are in the order of their stages", () => {
    expect([...builtinPlugins].sort(compareStages)).toEqual(builtinPlugins);
  });

  it.each(builtinPlugins)(
    "$id has sliders that start in their range",
    (plugin) => {
      for (const { default: initial, min, max, step } of Object.values(
        plugin.params,
      )) {
        expect(min).toBeLessThan(max);
        expect(step).toBeGreaterThan(0);
        expect(initial).toBeGreaterThanOrEqual(min);
        expect(initial).toBeLessThanOrEqual(max);
      }
    },
  );

  it.each(builtinPlugins)("$id has controls for its own sliders", (plugin) => {
    for (const control of plugin.controls ?? []) {
      const groups = paramsOf(control).map(
        (param) => plugin.params[param]?.group,
      );
      // How a picture is placed is apart from how much of it shows.
      if (control.kind === "picture") {
        const all = Object.values(plugin.params).map(({ group }) => group);
        expect(all).toContain(control.group);
        expect(groups).not.toContain(control.group);
        continue;
      }
      expect(new Set(groups)).toEqual(new Set([control.group]));
    }
  });

  it.each(builtinPlugins)(
    "$id has tracks of colors that a screen can show",
    async (plugin) => {
      const settings = fc.record(
        Object.fromEntries(
          Object.entries(plugin.params).map(([key, { min, max }]) => [
            key,
            fc.double({ min, max, noNaN: true }),
          ]),
        ),
      );
      const tracks = slidersOf(plugin).flatMap(([, { track }]) => track ?? []);
      await fc.assert(
        fc.property(settings, (values) => {
          for (const track of tracks) {
            const colors = track(values);
            expect(colors.length).toBeGreaterThan(1);
            for (const value of colors.flat()) {
              expect(value).toBeGreaterThanOrEqual(-1e-6);
              expect(value).toBeLessThanOrEqual(1 + 1e-6);
            }
          }
        }),
      );
    },
  );

  const grounds = builtinPlugins.flatMap(({ controls = [] }) =>
    controls.flatMap((control) =>
      control.kind === "curve" || control.kind === "points" ? control : [],
    ),
  );

  it.each(grounds)(
    "$label of $group has colors behind it that a screen can show",
    async ({ ground }) => {
      await fc.assert(
        fc.property(anyLevel, anyLevel, (x, y) => {
          for (const value of ground!(x, y)) {
            expect(value).toBeGreaterThanOrEqual(-1e-6);
            expect(value).toBeLessThanOrEqual(1 + 1e-6);
          }
        }),
      );
    },
  );

  // Those that are made have a shader and nothing else, which only a GPU can run.
  // `packages/effects` has the same tests for them.
  const isMade = new Set<RenderPlugin>(Object.values(made));
  const colorPlugins = builtinPlugins.filter(
    (plugin) => plugin.kind === "color" && !isMade.has(plugin),
  );

  it.each(colorPlugins)(
    "$id leaves any color alone by default",
    async (plugin) => {
      await fc.assert(
        fc.property(anyColor, (color) => {
          applyPlugin(plugin, {}, color).forEach((value, i) => {
            expect(value).toBeCloseTo(color[i]!, 5);
          });
        }),
      );
    },
  );

  it.each(colorPlugins)(
    "$id gives a number for any setting",
    async (plugin) => {
      const settings = fc.record(
        Object.fromEntries(
          Object.entries(plugin.params).map(([key, { min, max }]) => [
            key,
            fc.double({ min, max, noNaN: true }),
          ]),
        ),
      );
      await fc.assert(
        fc.property(anyColor, settings, (color, params) => {
          for (const value of applyPlugin(plugin, params, color)) {
            expect(Number.isFinite(value)).toBe(true);
          }
        }),
      );
    },
  );
});
