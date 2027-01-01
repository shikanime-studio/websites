import type { StreamFn } from "@earendil-works/pi-agent-core";
import type { Api, Model as PiModel } from "@earendil-works/pi-ai";
import type { ModelFailed } from "../model";
import type { OwnKey } from "../own-key";
import type { ReplyLimits } from "../reply";
import type { Run } from "./run";
import type { Thinker } from "./thinker";
import { openAICompletionsApi } from "@earendil-works/pi-ai/api/openai-completions.lazy";
import { Effect, Option, Redacted } from "effect";
import { failedAs, failureOf } from "./answer-status";

/** The models of providers, which Pi knows how to talk to. */

/** What Pi knows of the models of each provider: only the one in use is loaded. */
const load = {
  huggingface: () =>
    import("@earendil-works/pi-ai/providers/huggingface.models").then(
      ({ HUGGINGFACE_MODELS }) => ({
        streams: openAICompletionsApi(),
        models: new Map<string, PiModel<Api>>(
          Object.entries(HUGGINGFACE_MODELS),
        ),
      }),
    ),
  openrouter: () =>
    import("@earendil-works/pi-ai/providers/openrouter.models").then(
      ({ OPENROUTER_MODELS }) => ({
        streams: openAICompletionsApi(),
        models: new Map<string, PiModel<Api>>(
          Object.entries(OPENROUTER_MODELS),
        ),
      }),
    ),
};

/** What Pi has to know of a model that it was not told of yet. */
const unknown = {
  ...{ provider: "", reasoning: false, input: ["text" as const] },
  cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
  ...{ contextWindow: 128_000, maxTokens: 32_000 },
};

const chat = (baseUrl: string) => ({
  ...unknown,
  ...{ api: "openai-completions" as const, baseUrl },
});

const chatAt = {
  openrouter: "https://openrouter.ai/api/v1",
  huggingface: "https://router.huggingface.co/v1",
};

/**
 * Pi knows the models of the day it was built, and a provider may have newer
 * ones, which are then taken for one like this.
 */
const infoOf = (
  { provider, model: id, seesPictures }: OwnKey,
  known: ReadonlyMap<string, PiModel<Api>>,
): PiModel<Api> => {
  const info = known.get(id);
  // Pi would ask some of them in the way of the company that made them.
  const own: PiModel<Api> =
    info?.api === "openai-completions"
      ? info
      : { ...chat(chatAt[provider]), id, name: id };
  // The provider knows better than Pi, which would leave the pictures out.
  return seesPictures === undefined
    ? own
    : { ...own, input: seesPictures ? ["text", "image"] : ["text"] };
};

/**
 * Without what the libraries say of themselves and this computer. No provider needs
 * it, and a page may send only headers that the provider lists.
 */
const withoutStainless = (init: RequestInit = {}): RequestInit => {
  const headers = new Headers(init.headers);
  for (const name of [...headers.keys()]) {
    if (name.startsWith("x-stainless-")) headers.delete(name);
  }
  return { ...init, headers };
};

/** `run` is for what the libraries want as promises. */
export const keyed = Effect.fnUntraced(function* (
  own: OwnKey,
  run: Run,
  { mostTokens, retries, longestWait }: ReplyLimits,
): Effect.fn.Return<Thinker, ModelFailed> {
  const { streams, models } = yield* Effect.tryPromise({
    try: load[own.provider],
    catch: () => failedAs("away"),
  });
  const info = infoOf(own, models);
  let failure = Option.none<ModelFailed>();
  const failed = (now: Option.Option<ModelFailed>) =>
    Effect.sync(() => {
      failure = now;
    });
  /** Pi tells a failure in words only, so it is noticed here. */
  const watched: typeof fetch = (input, init) =>
    run(
      Effect.tryPromise(() => fetch(input, withoutStainless(init))).pipe(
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
      apiKey: Redacted.value(own.key),
      fetch: watched,
      // Browsers don't let a page say this, or ask the provider first.
      headers: { "User-Agent": null },
      ...{ maxRetries: retries, maxRetryDelayMs: longestWait },
      maxTokens: mostTokens,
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
