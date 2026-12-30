import type { ModelFailed } from "../model";
import type { Access, ModelChoice } from "../own-key";
import { Effect, Redacted, Schema } from "effect";
import { failedAs, failureOf } from "./answer-status";

/** The models that providers tell of. */

const headersFor = ({ key }: Access): Record<string, string> => ({
  authorization: `Bearer ${Redacted.value(key)}`,
});

const asked = Effect.fnUntraced(function* (
  address: string,
  headers: Record<string, string>,
): Effect.fn.Return<Response, ModelFailed> {
  const response = yield* Effect.tryPromise({
    try: (signal) =>
      fetch(address, { headers, signal, referrerPolicy: "no-referrer" }),
    catch: () => failedAs("away"),
  });
  if (!response.ok) return yield* Effect.fail(failureOf(response));
  return response;
});

/** What `schema` finds in the answer at this address. */
const read = <A>(address: string, schema: Schema.Decoder<A>) => {
  const decode = Schema.decodeUnknownEffect(schema);
  return (access: Access) =>
    asked(address, headersFor(access)).pipe(
      Effect.flatMap((response) =>
        Effect.tryPromise(() => response.json()).pipe(
          Effect.flatMap(decode),
          Effect.mapError(() => failedAs("unreadable")),
        ),
      ),
    );
};

/** The company comes first, as in "openai/gpt-oss-120b". */
const Company = /^[^/]*\//;

export const freeRouter = {
  ...{ id: "openrouter/free", name: "Free Models Router", isFree: true },
};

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
          output_modalities: Schema.Array(Schema.String),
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
          .map(({ id, name, pricing }) => ({
            ...{ id, name },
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
          .map(({ id }) => ({ id, name: id.replace(Company, "") })),
      );
  }
};
