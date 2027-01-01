import type { ModelFailed } from "./model";
import type { Access } from "./own-key";
import { Effect, Schema } from "effect";
import { Base64 } from "effect/encoding";
import { failedAs } from "./internal/answer-status";
import { asked, readAnswer } from "./internal/ask-provider";
import { ModelId } from "./own-key";

/**
 * Models that change a picture, at a provider where the person signed in. The
 * page sends the picture to the provider itself: no server of ours sees it. Of
 * the providers that people can sign in at, only OpenRouter has these.
 */

const Address = "https://openrouter.ai/api/v1/images";

/** A picture as a file, with what kind of file it is. */
export interface Picture {
  readonly bytes: Uint8Array;
  readonly type: string;
}

export interface PictureChoice {
  readonly id: string;
  readonly name: string;
  /** Proportions that it can be asked for, such as "4:3". */
  readonly ratios: readonly string[];
  /** Sizes that it can be asked for, such as "1K". */
  readonly sizes: readonly string[];
}

/** What to make of a picture. */
export interface Wanted {
  readonly model: string;
  readonly prompt: string;
  /** What it is given to look at, in the order that the prompt speaks of. */
  readonly pictures: readonly Picture[];
  /** One of `ratios` of the model, if it has any. */
  readonly ratio?: string | undefined;
  /** One of `sizes` of the model, if it has any. */
  readonly size?: string | undefined;
}

export interface Made extends Picture {
  /** What the provider took for it, in dollars, if it says. */
  readonly cost: number | null;
}

/** What it costs, by what is counted. */
export interface PriceOptions {
  /** How many pictures the model is given. */
  readonly pictures: number;
  /** The size that is asked for. */
  readonly size: string;
  /** Millions of pixels in each picture, for a model that counts those. */
  readonly megapixels: number;
}

const Choices = Schema.Struct({ values: Schema.Array(Schema.String) });
const isChoices = Schema.is(Choices);

const Listed = Schema.Struct({
  data: Schema.Array(
    Schema.Struct({
      id: ModelId,
      name: Schema.String,
      architecture: Schema.Struct({
        input_modalities: Schema.Array(Schema.String),
      }),
      supported_parameters: Schema.Struct({
        aspect_ratio: Schema.optionalKey(Schema.Unknown),
        resolution: Schema.optionalKey(Schema.Unknown),
        /** There for a model that can be given a picture. */
        input_references: Schema.optionalKey(Schema.Unknown),
      }),
    }),
  ),
});

const valuesOf = (parameter: unknown): readonly string[] =>
  isChoices(parameter) ? parameter.values : [];

const onlyOpenRouter = ({ provider }: Access) =>
  provider === "openrouter" ? Effect.void : Effect.fail(failedAs("missing"));

/** Those that can be given a picture to change. */
export const models = Effect.fn("PictureModel.models")(function* (
  access: Access,
): Effect.fn.Return<readonly PictureChoice[], ModelFailed> {
  yield* onlyOpenRouter(access);
  const answer = yield* asked(access, `${Address}/models`);
  const { data } = yield* readAnswer(answer, Listed);
  const found = data
    .filter(
      ({ architecture, supported_parameters: can }) =>
        architecture.input_modalities.includes("image") &&
        "input_references" in can,
    )
    .map(({ id, name, supported_parameters: can }) => ({
      ...{ id, name },
      ratios: valuesOf(can.aspect_ratio),
      sizes: valuesOf(can.resolution),
    }));
  if (found.length === 0) return yield* Effect.fail(failedAs("unreadable"));
  return found;
});

const Line = Schema.Struct({
  billable: Schema.String,
  unit: Schema.String,
  cost_usd: Schema.Finite,
  variant: Schema.optionalKey(Schema.NullOr(Schema.String)),
});
type Line = typeof Line.Type;

const Endpoints = Schema.Struct({
  endpoints: Schema.Array(Schema.Struct({ pricing: Schema.Array(Line) })),
});

/** How many units of a line one picture takes, or null if that isn't known. */
const unitsOf = (unit: string, { megapixels }: PriceOptions): number | null => {
  if (unit === "image") return 1;
  return unit === "megapixel" ? megapixels : null;
};

/** How many pictures each kind of line is about. */
const timesOf = (billable: string, { pictures }: PriceOptions): number => {
  if (billable === "output_image") return 1;
  return billable === "input_image" || billable === "input_reference"
    ? pictures
    : 0;
};

/** What one endpoint takes, or null if it counts what isn't known before. */
export function costOf(
  pricing: readonly Line[],
  options: PriceOptions,
): number | null {
  const lines = pricing.filter(
    ({ variant }) => !variant || variant === options.size,
  );
  if (!lines.some(({ billable }) => billable === "output_image")) return null;
  let sum = 0;
  for (const { billable, unit, cost_usd: cost } of lines) {
    const units = unitsOf(unit, options);
    if (units === null) return null;
    sum += cost * units * timesOf(billable, options);
  }
  return sum;
}

/** About how many dollars a picture takes at most, or null if none says. */
export const priceOf = Effect.fn("PictureModel.priceOf")(function* (
  access: Access,
  model: string,
  options: PriceOptions,
): Effect.fn.Return<number | null, ModelFailed> {
  yield* onlyOpenRouter(access);
  const answer = yield* asked(access, `${Address}/models/${model}/endpoints`);
  const { endpoints } = yield* readAnswer(answer, Endpoints);
  const costs = endpoints.map(({ pricing }) => costOf(pricing, options));
  const known = costs.filter((cost) => cost !== null);
  return known.length > 0 && known.length === costs.length
    ? Math.max(...known)
    : null;
});

/** What browsers can show. */
const Shown = Schema.Literals(["image/png", "image/jpeg", "image/webp"]);

const Answer = Schema.Struct({
  data: Schema.NonEmptyArray(
    Schema.Struct({
      b64_json: Schema.Uint8ArrayFromBase64,
      media_type: Schema.optionalKey(Shown),
    }),
  ),
  usage: Schema.optionalKey(
    Schema.Struct({
      cost: Schema.optionalKey(Schema.NullOr(Schema.Finite)),
    }),
  ),
});

const addressOf = ({ bytes, type }: Picture): string =>
  `data:${type};base64,${Base64.encode(bytes)}`;

/**
 * Makes a picture. It goes only to companies that keep nothing of what they are
 * sent, and a model that none of those runs is `missing`.
 */
export const make = Effect.fn("PictureModel.make")(function* (
  access: Access,
  { model, prompt, pictures, ratio, size }: Wanted,
): Effect.fn.Return<Made, ModelFailed> {
  yield* onlyOpenRouter(access);
  const answer = yield* asked(access, Address, {
    ...{ model, prompt, n: 1 },
    ...(ratio !== undefined && { aspect_ratio: ratio }),
    ...(size !== undefined && { resolution: size }),
    input_references: pictures.map((picture) => ({
      type: "image_url",
      image_url: { url: addressOf(picture) },
    })),
    provider: { zdr: true, data_collection: "deny" },
  });
  const { data, usage } = yield* readAnswer(answer, Answer);
  const [{ b64_json: bytes, media_type: type = "image/png" }] = data;
  return { bytes, type, cost: usage?.cost ?? null };
});
