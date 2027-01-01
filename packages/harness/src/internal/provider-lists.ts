import type { ModelFailed } from "../model";
import type { Access, ModelChoice } from "../own-key";
import { Effect, Schema } from "effect";
import { asked, readAnswer } from "./ask-provider";

/** The models that providers tell of. */

/** What `schema` finds in the answer at this address. */
const read =
  <A>(address: string, schema: Schema.Decoder<A>) =>
  (access: Access) =>
    asked(access, address).pipe(
      Effect.flatMap((response) => readAnswer(response, schema)),
    );

/** The company comes first, as in "openai/gpt-oss-120b". */
const Company = /^[^/]*\//;

export const freeRouter = {
  ...{ id: "openrouter/free", name: "Free Models Router", isFree: true },
  // It takes one that can, once there is a picture.
  seesPictures: true,
};

const Modalities = Schema.Array(Schema.String);

/** Nothing when the provider doesn't say. */
const sight = (modalities: typeof Modalities.Type | undefined) =>
  modalities && { seesPictures: modalities.includes("image") };

/** Of those of the user, which leaves out what their settings there forbid. */
const readOpenRouter = read(
  "https://openrouter.ai/api/v1/models/user",
  Schema.Struct({
    data: Schema.Array(
      Schema.Struct({
        id: Schema.String,
        name: Schema.String,
        supported_parameters: Schema.Array(Schema.String),
        architecture: Schema.Struct({
          input_modalities: Schema.optionalKey(Modalities),
          output_modalities: Modalities,
        }),
        pricing: Schema.Struct({
          prompt: Schema.String,
          completion: Schema.String,
        }),
      }),
    ),
  }),
);

const readHuggingFace = read(
  "https://router.huggingface.co/v1/models",
  Schema.Struct({
    data: Schema.Array(
      Schema.Struct({
        id: Schema.String,
        architecture: Schema.optionalKey(
          Schema.Struct({ input_modalities: Schema.optionalKey(Modalities) }),
        ),
        providers: Schema.Array(
          Schema.Struct({
            status: Schema.optionalKey(Schema.String),
            supports_tools: Schema.optionalKey(Schema.Boolean),
          }),
        ),
      }),
    ),
  }),
);

export const modelsOf = (
  access: Access,
): Effect.Effect<readonly ModelChoice[], ModelFailed> => {
  switch (access.provider) {
    case "openrouter":
      return Effect.map(readOpenRouter(access), ({ data }) => {
        const found = data
          .filter(
            ({ supported_parameters: can, architecture }) =>
              can.includes("tools") &&
              architecture.output_modalities.includes("text"),
          )
          .map(({ id, name, pricing, architecture }) => ({
            ...{ id, name, ...sight(architecture.input_modalities) },
            isFree:
              Number(pricing.prompt) === 0 && Number(pricing.completion) === 0,
          }));
        // It chooses among the free ones, and is not always in the list itself.
        return found.length === 0 ||
          found.some(({ id }) => id === freeRouter.id)
          ? found
          : [freeRouter, ...found];
      });
    case "huggingface":
      return Effect.map(readHuggingFace(access), ({ data }) =>
        data
          .filter(({ providers }) =>
            providers.some(
              ({ status, supports_tools: canUseTools }) =>
                canUseTools === true && (status ?? "live") === "live",
            ),
          )
          .map(({ id, architecture }) => ({
            ...{ id, name: id.replace(Company, "") },
            ...sight(architecture?.input_modalities),
          })),
      );
  }
};
