/// <reference path="./virtual.d.ts" />
import { Effect, Option } from "effect";
import guides from "virtual:module-guides";
import { guideIn } from "#guide/internal/languages";
import { NotLoaded } from "#guide/not-loaded";

/** The guide of a module in a language, or in English, if it has one. */
export const find = (module: string, language: string) =>
  Option.map(guideIn(guides, module, language), (guide) => ({
    ...guide,
    module,
  }));

export type ModuleGuide = Option.Option.Value<ReturnType<typeof find>>;

/** The text of a guide, without the name of the module over it. */
export const read = Effect.fn("ModuleGuides.read")(function* ({
  load,
  module,
}: ModuleGuide) {
  return yield* Effect.tryPromise({
    try: () => load(),
    catch: (cause) => new NotLoaded({ path: module, cause }),
  });
});
