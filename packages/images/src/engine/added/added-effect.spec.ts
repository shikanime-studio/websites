import type { Reach } from "./added-effect";
import { Option, Record, Schema } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  anyAddedEffect,
  anyDeclaration,
  anyName,
  anyPassesPlan,
  anyPictureId,
  waysOf,
} from "../../testings/added-effect";
import { MostPictures } from "../graph/picture-id";
import { checkPlugins, isActive } from "../plugin";
import {
  AddedEffectSchema,
  EffectDeclarationSchema,
  picturesOf,
  toRenderPlugin,
  trialsOf,
  unitOf,
} from "./added-effect";
import { EffectFormat } from "./effect-layout";
import { drawsOf, MostDraws, MostKept, mostKept } from "./effect-passes";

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

describe("the pictures of an added effect", () => {
  it("are named by what is in them, each once, and few", async () => {
    const pictures = fc.dictionary(
      ...[anyName, fc.oneof(anyPictureId, fc.string())],
      { maxKeys: MostPictures + 2 },
    );
    await fc.assert(
      fc.property(anyAddedEffect, pictures, (effect, ids) => {
        const declaration = {
          ...effect.declaration,
          pictures: Record.map(ids, (id) => ({ id })),
        };
        const all = Object.values(ids);
        const isFit =
          all.length <= MostPictures &&
          all.every((id) => /^[0-9a-f]{32}$/.test(id));
        expect(isTaken(declaration)).toBe(isFit);
        if (!isFit) return;
        const named = picturesOf({ declaration });
        expect(new Set(named)).toEqual(new Set(all));
        expect(new Set(named).size).toBe(named.length);
      }),
    );
  });
});

describe("the passes of an added effect", () => {
  it("can't be drawn too often, or keep too much at once", async () => {
    const isEffect = Schema.is(AddedEffectSchema);
    await fc.assert(
      fc.property(anyDeclaration, anyPassesPlan, (declaration, plan) => {
        const passes = plan.passes.map(({ name, times }) => [name, { times }]);
        const effect = {
          ...{ format: EffectFormat, code: " ", reads: plan.reads },
          declaration: { ...declaration, passes: Object.fromEntries(passes) },
          passes: plan.passes.map(({ name, reads }) => ({
            ...{ name, reads, code: " " },
          })),
        };
        expect(isEffect(effect)).toBe(
          drawsOf(plan) <= MostDraws && mostKept(plan) <= MostKept,
        );
        // One without a shader, or in another place.
        const isMissing = { ...effect, passes: effect.passes.slice(1) };
        if (plan.passes.length > 0) expect(isEffect(isMissing)).toBe(false);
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
          const { reach, passes: said = {} } = effect.declaration;
          const { passes = [], reads = [] } = effect;
          const plugin = toRenderPlugin(effect);
          const [params] = trialsOf(effect);
          const photo = { width: width * scale, height: height * scale };
          const looked = plugin.reach?.({ params: params!, photo, scale });
          const plan = {
            passes: passes.map((pass) => ({
              ...pass,
              times: said[pass.name]?.times ?? 1,
            })),
            reads,
          };
          // Every drawing on a way looks this far around what is before it.
          const ways = waysOf(plan).map((way) => [
            { far: reach, times: 1 },
            ...way.map((name) => ({
              far: said[name]?.reach,
              times: said[name]?.times ?? 1,
            })),
          ]);
          if (ways.flat().some(({ far }) => far === undefined)) {
            expect(looked).toBeUndefined();
            return;
          }
          const pixelsOf = (far: Reach = 0) =>
            typeof far === "object"
              ? far.pixels
              : Math.abs(typeof far === "string" ? params![far]! : far) *
                unitOf(photo);
          const sum = (way: (typeof ways)[number]) =>
            way.reduce((all, { far, times }) => all + pixelsOf(far) * times, 0);
          const pixels = Math.max(...ways.map(sum));
          const draws = Math.max(
            ...ways.map((way) => way.reduce((all, one) => all + one.times, 0)),
          );
          expect(looked!.width).toBe(looked!.height);
          const rounding = 1e-6 * (1 + pixels);
          expect(looked!.width).toBeGreaterThanOrEqual(pixels - rounding);
          expect(looked!.width).toBeLessThan(pixels + draws + rounding);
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
