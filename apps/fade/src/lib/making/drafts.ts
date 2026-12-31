import type { AddedEffect } from "@shikanime-studio/images";
import type { Ending } from "../ask/asked";
import type { Module } from "../plugins/modules";
import type { Tried, Values } from "../plugins/tried";
import type { Credit } from "./credit";
import { Data, Record } from "effect";
import { nameOf } from "../effects/own-effects";

/** An effect that someone changes by asking, until they keep it. */

/** One version of it, which nobody kept yet. */
export interface Draft {
  readonly source: string;
  readonly tried: Extract<Tried, { _tag: "own" }>;
  /** What the person asked for. */
  readonly asked: string;
  /** What the model says that it changed. */
  readonly said: string;
}

export type Now = Data.TaggedEnum<{
  // eslint-disable-next-line ts/no-empty-object-type -- Data.taggedEnum requires {} members
  Resting: {};
  // eslint-disable-next-line ts/no-empty-object-type -- Data.taggedEnum requires {} members
  Working: {};
  /** The last ask came to nothing. */
  Failed: { readonly ending: Ending; readonly said: string };
}>;
// eslint-disable-next-line ts/no-redeclare -- Data.taggedEnum pattern: value mirrors the type
export const Now = Data.taggedEnum<Now>();

export interface Making {
  /** Each made from the one before it. */
  readonly drafts: readonly Draft[];
  readonly now: Now;
}

export const NotMaking: Making = { drafts: [], now: Now.Resting() };

export const lastDraft = ({ drafts }: Making): Draft | undefined =>
  drafts.at(-1);

export const drafted = ({ drafts }: Making, draft: Draft): Making => ({
  ...{ drafts: [...drafts, draft], now: Now.Resting() },
});

/** Back to the version before the last one. */
export const undone = ({ drafts }: Making): Making => ({
  ...{ drafts: drafts.slice(0, -1), now: Now.Resting() },
});

/** What there is to change, and what becomes of it. */
export interface Subject {
  readonly source: string;
  readonly shown: Values;
  /** The effect of the person that the new version replaces. */
  readonly key: string | undefined;
  /** Somebody else's becomes one more, and says what it was made from. */
  readonly credit: Credit | undefined;
}

/** Effects are what can be changed so: other modules have no code to change. */
export function subjectOf(module: Module): Subject | undefined {
  if (module._tag === "new" && module.listed._tag === "effect") {
    const { source, shown = {}, name, author } = module.listed;
    return { source, shown, key: undefined, credit: { name, author } };
  }
  if (module._tag !== "effect") return undefined;
  const { effect, listed } = module;
  const { source, origin, key } = effect;
  const shown = effect.shown ?? listed?.shown ?? {};
  if (!origin) return { source, shown, key, credit: undefined };
  const name = listed?.name ?? nameOf(effect) ?? origin.id;
  return {
    ...{ source, shown, key: undefined },
    credit: { name, author: listed?.author },
  };
}

/** Where to show it: what the model says, as far as there are such sliders. */
export const shownWith = (
  { declaration }: AddedEffect,
  ...wanted: readonly Values[]
): Values => {
  const all: Values = Object.assign({}, ...wanted);
  return Record.map(declaration.sliders, (slider, name) =>
    Math.min(
      Math.max(
        Object.hasOwn(all, name) ? all[name]! : slider.default,
        slider.min,
      ),
      slider.max,
    ),
  );
};
