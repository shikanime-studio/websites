import * as fc from "fast-check";
import { Stages } from "../plugin";
import { EffectFormat } from "./effect-layout";

const number = fc.integer({ min: -1e6, max: 1e6 }).map((n) => n / 100);
const words = fc
  .string({ minLength: 1, maxLength: 40 })
  .filter((text) => text.trim() === text);

export const anyName = fc
  .stringMatching(/^[a-z][a-zA-Z0-9]{0,39}$/)
  .filter((name) => !(name in {}));

const anySlider = fc
  .record(
    {
      ...{ label: words, group: words, step: fc.constantFrom(0.01, 1) },
      range: fc
        .tuple(number, number, number)
        .map((numbers) => numbers.sort((a, b) => a - b))
        .filter(([min, , max]) => min! < max!),
    },
    { requiredKeys: ["label", "step", "range"] },
  )
  .map(({ range, ...slider }) => ({
    ...slider,
    ...{ min: range[0]!, default: range[1]!, max: range[2]! },
  }));

/** Anything that an effect can say of itself. */
export const anyDeclaration = fc
  .dictionary(anyName, anySlider, { minKeys: 1, maxKeys: 6 })
  .chain((sliders) =>
    fc.record(
      {
        ...{ id: anyName, label: words, icon: words, hint: words },
        workspace: fc.constantFrom("color" as const, "effects" as const),
        stage: fc.constantFrom(...Stages),
        sliders: fc.constant(sliders),
        reach: fc.oneof(
          number.map(Math.abs),
          fc.constantFrom(...Object.keys(sliders)),
        ),
      },
      { requiredKeys: ["id", "label", "sliders"] },
    ),
  );

export const anyAddedEffect = fc.record({
  format: fc.constant(EffectFormat),
  declaration: anyDeclaration,
  code: fc.string({ minLength: 1 }),
});
