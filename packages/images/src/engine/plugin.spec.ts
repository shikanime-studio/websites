import type { ColorPlugin, Control } from "./plugin";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  checkPlugins,
  defineColorPlugin,
  definePassPlugin,
  isActive,
  paramValues,
} from "./plugin";

const name = fc.stringMatching(/^[a-z][a-zA-Z0-9]{0,8}$/);
const value = fc.double({
  min: -1,
  max: 1,
  noNaN: true,
  noDefaultInfinity: true,
});

const plugin: fc.Arbitrary<ColorPlugin> = fc
  .record({
    id: name,
    defaults: fc.dictionary(name, value, { minKeys: 1, maxKeys: 5 }),
  })
  .map(({ id, defaults }) =>
    defineColorPlugin({
      id,
      label: id,
      params: Object.fromEntries(
        Object.entries(defaults).map(([key, initial]) => [
          key,
          { label: key, default: initial, min: -1, max: 1, step: 0.01 },
        ]),
      ),
      apply: (color) => color,
    }),
  );

/** A plugin, and values for some of its parameters. */
const configured = plugin.chain((defined) =>
  fc.record({
    defined: fc.constant(defined),
    set: fc.dictionary(fc.constantFrom(...Object.keys(defined.params)), value),
  }),
);

describe("paramValues", () => {
  it("gives what was set, and the default of everything else", async () => {
    await fc.assert(
      fc.property(configured, ({ defined, set }) => {
        const defaults = paramValues(defined, {});
        expect(Object.keys(defaults)).toEqual(Object.keys(defined.params));
        for (const [key, spec] of Object.entries(defined.params)) {
          expect(defaults[key]).toBe(spec.default);
        }
        expect(paramValues(defined, { [defined.id]: set })).toEqual({
          ...defaults,
          ...set,
        });
      }),
    );
  });
});

describe("isActive", () => {
  it("is true exactly when some value is not the default", async () => {
    await fc.assert(
      fc.property(configured, ({ defined, set }) => {
        const isChanged = Object.entries(set).some(
          ([key, now]) => now !== defined.params[key]!.default,
        );
        expect(isActive(defined, { [defined.id]: set })).toBe(isChanged);
        expect(isActive(defined, { [`${defined.id}2`]: set })).toBe(false);
      }),
    );
  });
});

describe("checkPlugins", () => {
  it("accepts any set of named plugins, unless two share a name", async () => {
    await fc.assert(
      fc.property(fc.array(plugin, { maxLength: 6 }), (plugins) => {
        const names = new Set(plugins.map(({ id }) => id));
        const check = () => checkPlugins(plugins);
        if (names.size === plugins.length) expect(check).not.toThrow();
        else expect(check).toThrow("Two plugins");
      }),
    );
  });

  it("refuses a control for a slider that is not there", async () => {
    await fc.assert(
      fc.property(plugin, name, name, (defined, hue, amount) => {
        const wheel = { kind: "wheel", label: "Wheel", hue, amount } as const;
        const check = () => checkPlugins([{ ...defined, controls: [wheel] }]);
        const isThere = [hue, amount].every((one) => one in defined.params);
        if (isThere) expect(check).not.toThrow();
        else expect(check).toThrow("which it has not");
      }),
    );
  });

  it("refuses a curve whose points do not go from left to right", async () => {
    const places = fc.array(fc.integer({ min: 0, max: 100 }), {
      minLength: 2,
      maxLength: 5,
    });
    await fc.assert(
      fc.property(plugin, places, (defined, ats) => {
        const param = Object.keys(defined.params)[0]!;
        const points = ats.map((at) => ({ param, at: at / 100 }));
        const curve: Control = {
          ...{ kind: "curve", label: "Curve", axis: "tone", points },
          ...{ from: "level", through: "linear" },
        };
        const check = () => checkPlugins([{ ...defined, controls: [curve] }]);
        const isRising = ats.every((at, i) => i === 0 || at > ats[i - 1]!);
        if (isRising) expect(check).not.toThrow();
        else expect(check).toThrow("not in place");
      }),
    );
  });

  it("refuses names a shader could not have, and a plugin to no purpose", async () => {
    const bad = fc.string().filter((text) => !/^[a-z][a-z0-9]*$/i.test(text));
    await fc.assert(
      fc.property(plugin, bad, (defined, id) => {
        const { params } = defined;
        const [spec] = Object.values(params);
        const refused = "is not a valid name";
        expect(() => checkPlugins([{ ...defined, id }])).toThrow(refused);
        expect(() =>
          checkPlugins([{ ...defined, params: { ...params, [id]: spec! } }]),
        ).toThrow(refused);
        expect(() => checkPlugins([{ ...defined, params: {} }])).toThrow(
          "no parameters",
        );
      }),
    );
  });
});

describe("definePassPlugin", () => {
  it("marks the plugin as one that needs the whole image", () => {
    const create = () => () => {};
    const rest = { id: "a", label: "A", params: {} };
    expect(definePassPlugin({ ...rest, create }).kind).toBe("pass");
  });
});
