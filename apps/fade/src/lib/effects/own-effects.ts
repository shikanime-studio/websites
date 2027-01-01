import type { ProblemKind } from "@shikanime-studio/effects";
import type { AddedEffect, RenderPlugin } from "@shikanime-studio/images";
import { AddedEffectSchema, toRenderPlugin } from "@shikanime-studio/images";
import { Option, Schema } from "effect";

/** Effects that people wrote or were given, beside those that Fade has. */

/** Which effect of the marketplace it is, and what that was when it came. */
export const OriginSchema = Schema.Struct({
  id: Schema.String,
  source: Schema.String,
});

const OwnEffectSchema = Schema.Struct({
  /** Stays the same when the effect gets another name. */
  key: Schema.String,
  addedAt: Schema.Finite,
  /** Its TypeScript as it was typed, also when that is not finished. */
  source: Schema.String,
  /** Not there for one that someone wrote or opened from a file. */
  origin: Schema.optionalKey(OriginSchema),
  /** Its source when the drive last had the same. */
  inDrive: Schema.optionalKey(Schema.String),
  /** Where its sliders show what it does, for one that was asked for. */
  shown: Schema.optionalKey(Schema.Record(Schema.String, Schema.Finite)),
  /** Not there for one that a person wrote, opened or added. */
  madeBy: Schema.optionalKey(Schema.Literal("assistant")),
  /** Made of the last source that was an effect. */
  effect: Schema.optionalKey(AddedEffectSchema),
});
export type OwnEffect = typeof OwnEffectSchema.Type;

const RecordSchema = Schema.Struct({
  ...OwnEffectSchema.fields,
  effect: Schema.optionalKey(Schema.Unknown),
});

const effectFrom = Schema.decodeUnknownOption(AddedEffectSchema);

/**
 * What was stored, if it can be read. A shader from another Fade may be of no
 * use to this one, but the source always is.
 */
export const ownEffectFrom = (record: unknown): Option.Option<OwnEffect> =>
  Option.map(
    Schema.decodeUnknownOption(RecordSchema)(record),
    ({ effect, ...rest }) => {
      const made = effectFrom(effect);
      return Option.isSome(made) ? { ...rest, effect: made.value } : rest;
    },
  );

/** What went wrong with an effect: with its code, or with it in Fade. */
export interface Trouble {
  readonly kind:
    | ProblemKind
    /** Another effect goes by its id. */
    | "taken"
    /** The GPU does not take its shader. */
    | "refused"
    /** A picture that it draws with is nowhere to be found. */
    | "picture";
  readonly message: string;
  readonly line?: number | undefined;
  readonly column?: number | undefined;
}

const plugins = new WeakMap<AddedEffect, RenderPlugin>();

/** The same one every time, so that it only starts again when it changed. */
export function pluginOf(effect: AddedEffect): RenderPlugin {
  const known = plugins.get(effect);
  if (known) return known;
  const plugin = toRenderPlugin(effect);
  plugins.set(effect, plugin);
  return plugin;
}

/** Of the effect. Its pictures have ids too, which are longer. */
const IdInSource =
  /(\bid:\s*["'`])(?![0-9a-f]{32}["'`])([a-z][a-z0-9]*)(["'`])/i;

/** An example under an id that is free, so that it can be added twice. */
export function withFreeId(
  source: string,
  isTaken: (id: string) => boolean,
): string {
  return source.replace(
    IdInSource,
    (_, before: string, id: string, after: string) => {
      let free = id;
      for (let i = 2; isTaken(free); i++) free = `${id}${i}`;
      return `${before}${free}${after}`;
    },
  );
}

/** What to call an effect that never was one yet. */
export const idIn = (source: string): string | undefined =>
  IdInSource.exec(source)?.[2];

/** How an effect is called, or nothing while it never was one. */
export const nameOf = ({ effect, source }: OwnEffect): string | undefined =>
  effect?.declaration.label ?? idIn(source);

/** The same code under another id. */
export const withId = (source: string, id: string | undefined): string =>
  id === undefined
    ? source
    : source.replace(
        IdInSource,
        (_, before: string, _own: string, after: string) =>
          `${before}${id}${after}`,
      );

/** The next text of an effect, under the id that edits know it by. */
export const sourceForUpdate = (own: OwnEffect, listed: string): string =>
  withId(listed, idIn(own.source));

/** Whether someone changed the code of an effect from the marketplace. */
export const isRewritten = ({ source, origin }: OwnEffect): boolean =>
  origin !== undefined && source !== withId(origin.source, idIn(source));

/** Where a line starts and ends in a text, to select it. */
export function placeOfLine(
  text: string,
  line: number,
): readonly [start: number, end: number] {
  const lines = text.split("\n");
  const at = Math.min(Math.max(line, 1), lines.length) - 1;
  const start = lines
    .slice(0, at)
    .reduce((sum, { length }) => sum + length + 1, 0);
  return [start, start + lines[at]!.length];
}
