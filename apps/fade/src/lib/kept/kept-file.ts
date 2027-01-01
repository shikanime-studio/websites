import type { Option } from "effect";
import type { Gone } from "./kept-verdict";
import { MostSource } from "@shikanime-studio/effects";
import { SentPictureSchema } from "@shikanime-studio/fade-sdk/shared-module";
import { Effect, Match, Option as Options, Schema } from "effect";
import { OwnActionSchema } from "../actions/own-actions";
import { OriginSchema } from "../effects/own-effects";
import { LiveSchema } from "../live/live-modules";
import { PresetSchema } from "../presets/presets";

/**
 * A module that someone added, as a file in their Boites. It is called like the
 * module, which is the same on all their devices.
 */

/** All but effects are called what the settings call them. */
const common = { format: Schema.Literal(1), key: Schema.NonEmptyString };

const EffectFile = Schema.Struct({
  ...common,
  /** The first files were all of effects, and did not say so. */
  kind: Schema.Literal("effect").pipe(
    Schema.withDecodingDefaultKey(Effect.succeed("effect" as const)),
  ),
  addedAt: Schema.Finite,
  source: Schema.String.check(Schema.isMaxLength(MostSource)),
  origin: Schema.optionalKey(OriginSchema),
  /** What it draws with. The source only names them. */
  pictures: Schema.optionalKey(Schema.Array(SentPictureSchema)),
});
const PresetFile = Schema.Struct({
  ...{ ...common, kind: Schema.Literal("preset"), preset: PresetSchema },
});
const ActionFile = Schema.Struct({
  ...{ ...common, kind: Schema.Literal("action"), action: OwnActionSchema },
});
const LiveFile = Schema.Struct({
  ...{ ...common, kind: Schema.Literal("live"), live: LiveSchema },
});
/** What other devices have to know of one that is no longer synced. */
const GoneFile = Schema.Struct({
  ...{ ...common, kind: Schema.Literals(["apart", "deleted"]) },
});

const KeptModuleSchema = Schema.Union([
  EffectFile,
  PresetFile,
  ActionFile,
  LiveFile,
]);
export type KeptModule = typeof KeptModuleSchema.Type;
export type KeptEffect = typeof EffectFile.Type;
type GoneModule = typeof GoneFile.Type;

const Written = Schema.fromJsonString(
  Schema.Union([KeptModuleSchema, GoneFile]),
);

const Ending = ".json";
export const fileOf = (key: string): string => `${key}${Ending}`;

/** The file of one, or nothing for one that is too long. */
export const writeKept = Schema.encodeOption(Written);

/** Whether a file says that, in place of a module. */
export const isGone = (file: GoneModule | KeptModule): file is GoneModule =>
  file.kind === "apart" || file.kind === "deleted";

/** What is left of its file then, without the code. */
export const gone = (key: string, kind: Gone): GoneModule => ({
  ...{ format: 1, kind, key },
});

const read = Schema.decodeUnknownOption(Written);

/** Only a file that is called like its module is one of ours. */
export const readKept = (
  file: string,
  text: string,
): Option.Option<GoneModule | KeptModule> =>
  Options.filter(read(text), ({ key }) => fileOf(key) === file);

const sorted = (_: string, value: unknown): unknown =>
  Schema.is(Schema.Record(Schema.String, Schema.Unknown))(value) &&
  !Array.isArray(value)
    ? Object.fromEntries(
        Object.entries(value).sort(([a], [b]) => (a < b ? -1 : 1)),
      )
    : value;

/** What two devices must have the same, as a text. */
export const saidBy: (module: KeptModule) => string =
  Match.type<KeptModule>().pipe(
    Match.discriminatorsExhaustive("kind")({
      effect: ({ source }) => source,
      action: ({ action }) => action.source,
      live: ({ live }) => live.source,
      preset: ({ preset }) => JSON.stringify(preset, sorted),
    }),
  );

/** Which of the marketplace it is, for one that two devices can both add. */
export const originOf: (module: KeptModule) => string | undefined =
  Match.type<KeptModule>().pipe(
    Match.discriminatorsExhaustive("kind")({
      effect: ({ origin }) => origin?.id,
      action: () => undefined,
      live: () => undefined,
      preset: ({ preset }) => preset.origin,
    }),
  );
