import { Effect, Schema } from "effect";
import { ModelFailed } from "../model";

/** What the answers of providers mean, when they are not what was asked for. */

type Reason = ModelFailed["reason"];

/** Says nothing of what the provider wrote, which may repeat what it was sent. */
export const failedAs = (reason: Reason): ModelFailed =>
  new ModelFailed({ reason, message: `The provider: ${reason}` });

const reasonOf = (status: number): Reason => {
  if (status === 401 || status === 403) return "refused";
  if (status === 402) return "unpaid";
  if (status === 404) return "missing";
  if (status === 413) return "tooLong";
  if (status === 429) return "busy";
  return status >= 500 ? "away" : "broken";
};

/** Google says of a wrong key only that the request is a bad one. */
const WrongKey = Schema.Struct({
  error: Schema.Struct({
    details: Schema.Array(
      Schema.Struct({ reason: Schema.optionalKey(Schema.String) }),
    ),
  }),
});
const readWrongKey = Schema.decodeUnknownEffect(WrongKey);

/** Why there is no answer in `response`, which can still be read after. */
export const failureOf = (response: Response): Effect.Effect<ModelFailed> => {
  const { status } = response;
  if (status !== 400) return Effect.succeed(failedAs(reasonOf(status)));
  return Effect.tryPromise(() => response.clone().json()).pipe(
    Effect.flatMap(readWrongKey),
    Effect.map(({ error }) =>
      error.details.some(({ reason }) => reason?.startsWith("API_KEY_")),
    ),
    Effect.orElseSucceed(() => false),
    Effect.map((isKey) => failedAs(isKey ? "refused" : "broken")),
  );
};
