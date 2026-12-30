import { Option, Schema } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { checkPlugins, isActive } from "../plugin";
import {
  AddedEffectSchema,
  EffectDeclarationSchema,
  toRenderPlugin,
  trialsOf,
  unitOf,
} from "./added-effect";
import {
  anyAddedEffect,
  anyDeclaration,
  anyName,
} from "./added-effect-fixture";

const isTaken = (value: unknown) =>
  Option.isSome(Schema.decodeUnknownOption(EffectDeclarationSchema)(value));

describe("the schema of an added effect", () => {
  it("takes an effect as it was sent, and every module is a valid one", async () => {
    const read = Schema.decodeUnknownSync(AddedEffectSchema);
    await fc.assert(
      fc.property(anyAddedEffect, (effect) => {
        const known = read(JSON.parse(JSON.stringify(effect)));
        expect(known).toEqual(effect);
        // Its shader has them in this order.
        const sliders = Object.keys(effect.declaration.sliders);
        expect(Object.keys(known.declaration.sliders)).toEqual(sliders);
        expect(() => checkPlugins([toRenderPlugin(known)])).not.toThrow();
      }),
    );
  });
});

describe("the schema of what an effect says of itself", () => {
  it("refuses names that a shader or an object can't have", async () => {
    const bad = fc.oneof(
      fc.string().filter((name) => !/^[a-z][a-z0-9]*$/i.test(name)),
      fc.constantFrom("constructor", "toString", "valueOf"),
      fc.stringMatching(/^[a-z]{41,60}$/),
    );
    await fc.assert(
      fc.property(anyDeclaration, bad, (declaration, name) => {
        const [slider] = Object.values(declaration.sliders);
        expect(isTaken({ ...declaration, id: name })).toBe(false);
        expect(isTaken({ ...declaration, sliders: { [name]: slider } })).toBe(
          false,
        );
      }),
    );
  });

  it("refuses sliders that start outside of their range", async () => {
    await fc.assert(
      fc.property(
        ...[anyDeclaration, fc.double({ min: 0.001, max: 1e6, noNaN: true })],
        fc.boolean(),
        (declaration, by, isAbove) => {
          const [name, slider] = Object.entries(declaration.sliders)[0]!;
          const initial = isAbove ? slider.max + by : slider.min - by;
          const sliders = { [name]: { ...slider, default: initial } };
          const { reach: _, ...rest } = declaration;
          expect(isTaken({ ...rest, sliders })).toBe(false);
        },
      ),
    );
  });

  it("refuses to look as far as a slider that is not there", async () => {
    await fc.assert(
      fc.property(anyDeclaration, anyName, (declaration, reach) => {
        expect(isTaken({ ...declaration, reach })).toBe(
          Object.hasOwn(declaration.sliders, reach),
        );
      }),
    );
  });
});

describe("toRenderPlugin", () => {
  const side = fc.integer({ min: 1, max: 12000 });

  it("looks as far at any size of the drawing", async () => {
    await fc.assert(
      fc.property(
        ...[anyAddedEffect, side, side],
        fc.double({ min: 0.01, max: 1, noNaN: true }),
        (effect, width, height, scale) => {
          const { reach } = effect.declaration;
          const plugin = toRenderPlugin(effect);
          const [params] = trialsOf(effect);
          const photo = { width: width * scale, height: height * scale };
          const looked = plugin.reach?.({ params: params!, photo, scale });
          if (reach === undefined) {
            expect(looked).toBeUndefined();
            return;
          }
          const far = Math.abs(
            typeof reach === "string" ? params![reach]! : reach,
          );
          const pixels = far * unitOf(photo);
          expect(looked!.width).toBe(looked!.height);
          expect(looked!.width).toBeGreaterThanOrEqual(pixels);
          expect(looked!.width).toBeLessThan(pixels + 1);
        },
      ),
    );
  });
});

describe("trialsOf", () => {
  it("tries the effect as it starts, and then with every slider moved", async () => {
    await fc.assert(
      fc.property(anyAddedEffect, (effect) => {
        const plugin = toRenderPlugin(effect);
        const { id, sliders } = effect.declaration;
        const [start, ...others] = trialsOf(effect);
        expect(isActive(plugin, { [id]: start! })).toBe(false);
        for (const [name, { min, max }] of Object.entries(sliders)) {
          expect(others.map((values) => values[name])).toEqual([min, max]);
        }
      }),
    );
  });
});
