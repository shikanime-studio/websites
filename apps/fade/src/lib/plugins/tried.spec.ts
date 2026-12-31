import type {
  ListedEffect,
  ListedPreset,
} from "@shikanime-studio/effects/listed";
import { overlaysOf } from "@shikanime-studio/images";
import { anyAddedEffect } from "@shikanime-studio/images/testings/added-effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { PresetSliders, shownValues, slidersOf, triedGraph } from "./tried";

const about = { name: "A", author: "B", about: { en: "C" }, tags: [] };
const id = fc.stringMatching(/^[a-z]{1,8}$/).filter((name) => !(name in {}));
const number = fc.integer({ min: 1, max: 99 });
const sliders = fc.dictionary(
  id,
  number.map((start) => ({
    ...{ label: "A", default: start, min: 0, max: 100, step: 1 },
  })),
);

describe("shownValues", () => {
  it("is what its picture asks for, and the start of all others", async () => {
    await fc.assert(
      fc.property(sliders, fc.dictionary(id, number), (sliders, shown) => {
        const listed: ListedEffect = {
          ...{ ...about, _tag: "effect", id: "a", source: "", shown },
        };
        const values = shownValues(listed, sliders);
        expect(Object.keys(values)).toEqual(Object.keys(sliders));
        for (const [name, slider] of Object.entries(sliders)) {
          expect(values[name]).toBe(shown[name] ?? slider.default);
        }
      }),
    );
  });
});

describe("triedGraph", () => {
  it("gives an effect its values, and a preset its strength", async () => {
    const values = fc.dictionary(id, number);
    const strength = fc.double({ min: 0, max: 1, noNaN: true });
    await fc.assert(
      fc.property(
        anyAddedEffect,
        values,
        strength,
        (made, values, strength) => {
          const { id } = made.declaration;
          const effect: ListedEffect = {
            ...{ ...about, _tag: "effect", id, source: "" },
          };
          const preset: ListedPreset = {
            ...{ ...about, _tag: "preset", id, modules: { [id]: values } },
          };
          const modules = { [id]: values };
          // One that someone shared has an id of its own on the marketplace.
          const shared = { ...effect, id: `${id}-` };
          expect(overlaysOf(triedGraph(shared, values, made))).toMatchObject([
            { modules },
          ]);
          expect(overlaysOf(triedGraph(effect, values))).toMatchObject([
            { modules, opacity: 1 },
          ]);
          expect(overlaysOf(triedGraph(preset, { strength }))).toMatchObject([
            { modules, opacity: strength },
          ]);
          expect(slidersOf(preset, null)).toBe(PresetSliders);
          expect(slidersOf(effect, null)).toEqual({});
        },
      ),
    );
  });
});
