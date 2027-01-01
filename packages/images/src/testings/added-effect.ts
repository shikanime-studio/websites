import type { AddedEffect } from "../engine/added/added-effect";
import type { PassesPlan } from "../engine/added/effect-passes";
import * as fc from "fast-check";
import { EffectFormat } from "../engine/added/effect-layout";
import {
  drawsOf,
  MostDraws,
  MostKept,
  mostKept,
  MostPasses,
} from "../engine/added/effect-passes";
import { MostPictures } from "../engine/graph/picture-id";
import { Stages } from "../engine/plugin";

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

/** What pictures are called: hexadecimal numbers. */
export const anyPictureId = fc
  .array(fc.constantFrom(..."0123456789abcdef"), {
    ...{ minLength: 32, maxLength: 32 },
  })
  .map((digits) => digits.join(""));

const anyPictures = fc.dictionary(
  anyName,
  fc.record({ id: anyPictureId }, { noNullPrototype: true }),
  { maxKeys: MostPictures, noNullPrototype: true },
);

/** Anything that an effect can say of itself. */
export const anyDeclaration = fc
  .dictionary(anyName, anySlider, { minKeys: 1, maxKeys: 6 })
  .chain((sliders) =>
    fc.record(
      {
        ...{ id: anyName, label: words, icon: words },
        ...{ hint: words, guide: words },
        workspace: fc.constantFrom("color" as const, "effects" as const),
        stage: fc.constantFrom(...Stages),
        sliders: fc.constant(sliders),
        reach: fc.oneof(
          number.map(Math.abs),
          fc.constantFrom(...Object.keys(sliders)),
          fc.record(
            { pixels: number.map(Math.abs) },
            { noNullPrototype: true },
          ),
        ),
        pictures: anyPictures,
      },
      { requiredKeys: ["id", "label", "sliders"] },
    ),
  );

const code = fc.string({ minLength: 1 });

const anySingle = fc.record({
  format: fc.constant(EffectFormat),
  declaration: anyDeclaration,
  code,
});

/** Passes that read any of those before them, or nothing. */
export const anyPassesPlan: fc.Arbitrary<PassesPlan> = fc
  .uniqueArray(anyName, { maxLength: MostPasses })
  .chain((names) =>
    fc.record({
      passes: fc.tuple(
        ...names.map((name, index) =>
          fc
            .record({
              times: fc.oneof(fc.constant(1), fc.integer({ min: 2, max: 8 })),
              reads: fc.subarray(names.slice(0, index)),
              isAgain: fc.boolean(),
            })
            .map(({ times, reads, isAgain }) => ({
              ...{ name, times },
              reads: times > 1 && isAgain ? [...reads, name] : reads,
            })),
        ),
      ),
      reads: fc.subarray(names),
    }),
  );

/** Every way through the passes from the result, as the names on it. */
export function waysOf({ passes, reads }: PassesPlan): readonly string[][] {
  const readsOf = new Map(passes.map(({ name, reads }) => [name, reads]));
  const from = (name: string): string[][] => {
    const next = readsOf.get(name)!.filter((read) => read !== name);
    return [[name], ...next.flatMap(from).map((way) => [name, ...way])];
  };
  return [[], ...reads.flatMap(from)];
}

/** One for each pass that there may be. */
const each = <A>(one: fc.Arbitrary<A>) =>
  fc.array(one, { minLength: MostPasses, maxLength: MostPasses });

const anyWithPasses = fc
  .tuple(
    ...[anySingle, each(code)],
    anyPassesPlan.filter(
      (plan) =>
        plan.passes.length > 0 &&
        drawsOf(plan) <= MostDraws &&
        mostKept(plan) <= MostKept,
    ),
    each(fc.option(fc.nat({ max: 50 }), { nil: undefined })),
  )
  .map(([effect, codes, { passes, reads }, reaches]) => ({
    ...{ ...effect, reads },
    declaration: {
      ...effect.declaration,
      passes: Object.fromEntries(
        passes.map(({ name, times }, index) => {
          const reach = reaches[index];
          return [name, { times, ...(reach !== undefined && { reach }) }];
        }),
      ),
    },
    passes: passes.map(({ name, reads }, index) => ({
      ...{ name, reads },
      code: codes[index]!,
    })),
  }));

/** Any effect that can be drawn, with passes or without. */
export const anyAddedEffect: fc.Arbitrary<AddedEffect> = fc.oneof(
  anySingle,
  anyWithPasses,
);
