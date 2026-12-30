import type { StreamFn } from "@earendil-works/pi-agent-core";
import type { Api, Model as PiModel } from "@earendil-works/pi-ai";
import type { ModelFailed } from "../model";
import type { OwnKey } from "../own-key";
import type { Run } from "./run";
import type { Thinker } from "./thinker";
import { anthropicMessagesApi } from "@earendil-works/pi-ai/api/anthropic-messages.lazy";
import { googleGenerativeAIApi } from "@earendil-works/pi-ai/api/google-generative-ai.lazy";
import { Effect, Option, Redacted } from "effect";
import { failedAs, failureOf } from "./answer-status";

/** The models of providers, which Pi knows how to talk to. */

/** Each provider brings a library of its own: only the one in use is loaded. */
const load = {
  anthropic: () =>
    import("@earendil-works/pi-ai/providers/anthropic.models").then(
      ({ ANTHROPIC_MODELS }) => ({
        streams: anthropicMessagesApi(),
        models: new Map<string, PiModel<Api>>(Object.entries(ANTHROPIC_MODELS)),
      }),
    ),
  google: () =>
    import("@earendil-works/pi-ai/providers/google.models").then(
      ({ GOOGLE_MODELS }) => ({
        streams: googleGenerativeAIApi(),
        models: new Map<string, PiModel<Api>>(Object.entries(GOOGLE_MODELS)),
      }),
    ),
};

/** Some sliders and a sentence are far less. It is what one reply can cost. */
const MostTokens = 8000;

/** `run` is for what the libraries want as promises. */
export const keyed = Effect.fnUntraced(function* (
  { provider, model: id, key }: OwnKey,
  run: Run,
): Effect.fn.Return<Thinker, ModelFailed> {
  const { streams, models } = yield* Effect.tryPromise({
    try: load[provider],
    catch: () => failedAs("away"),
  });
  const info = yield* Effect.fromNullishOr(models.get(id)).pipe(
    Effect.mapError(() => failedAs("missing")),
  );
  let failure = Option.none<ModelFailed>();
  const failed = (now: Option.Option<ModelFailed>) =>
    Effect.sync(() => {
      failure = now;
    });
  /** Pi tells a failure in words only, so it is noticed here. */
  const watched: typeof fetch = (input, init) =>
    run(
      Effect.tryPromise(() => fetch(input, init)).pipe(
        Effect.tapError(() => failed(Option.some(failedAs("away")))),
        Effect.tap((response) =>
          response.ok
            ? failed(Option.none())
            : Effect.flatMap(failureOf(response), (why) =>
                failed(Option.some(why)),
              ),
        ),
      ),
    );
  const streamFn: StreamFn = (model, context, options) =>
    streams.streamSimple(model, context, {
      ...options,
      apiKey: Redacted.value(key),
      fetch: watched,
      // Browsers don't let a page say this, or ask the provider first.
      headers: { "User-Agent": null },
      ...{ maxRetries: 2, maxRetryDelayMs: 5000, maxTokens: MostTokens },
      reasoning: "low",
      // Nothing of the conversation is to stay with the provider for later.
      disableContinuation: true,
    });
  return {
    ...{ info, streamFn },
    // Providers check that what was said before is still the same.
    isForgetful: false,
    failure: () => Option.getOrElse(failure, () => failedAs("broken")),
  };
});
