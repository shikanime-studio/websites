import type { ModelFailed } from "./model";
import { Effect, Redacted, Schema } from "effect";
import { failedAs, failureOf } from "./internal/answer-status";

/**
 * A model that runs at a provider, with a key that the person got there. The page
 * talks to the provider itself: no server of ours is told of the key.
 */

export const ProviderId = Schema.Literals(["anthropic", "google"]);
export type ProviderId = typeof ProviderId.Type;

/** A provider that answers pages, and those of its models that fit here. */
export interface Provider {
  readonly name: string;
  /** Who runs it, and is sent what is asked. */
  readonly company: string;
  /** Where a person gets a key. */
  readonly keysAt: string;
  /** The first is the one to begin with. */
  readonly models: readonly [ModelChoice, ...ReadonlyArray<ModelChoice>];
}

export interface ModelChoice {
  readonly id: string;
  readonly name: string;
}

export const providers: Readonly<Record<ProviderId, Provider>> = {
  anthropic: {
    name: "Claude",
    company: "Anthropic",
    keysAt: "https://platform.claude.com/settings/keys",
    models: [
      { id: "claude-haiku-5-5", name: "Claude Haiku 5.5" },
      { id: "claude-sonnet-5-6", name: "Claude Sonnet 5.6" },
      { id: "claude-opus-5-6", name: "Claude Opus 5.6" },
    ],
  },
  google: {
    name: "Gemini",
    company: "Google",
    keysAt: "https://aistudio.google.com/apikey",
    // Google moves these on to its newest by itself.
    models: [
      { id: "gemini-flash-lite-latest", name: "Gemini Flash-Lite" },
      { id: "gemini-flash-latest", name: "Gemini Flash" },
      { id: "gemini-pro-latest", name: "Gemini Pro" },
    ],
  },
};

/** What a header can hold. */
const KeyText = /^[\w.-]{20,300}$/;

const isKeyOf = ({
  provider,
  key,
}: {
  readonly provider: ProviderId;
  readonly key: Redacted.Redacted;
}): boolean => {
  const text = Redacted.value(key);
  // A token of a Claude subscription is no key, and not meant for other apps.
  return (
    KeyText.test(text) &&
    (provider !== "anthropic" || text.startsWith("sk-ant-api"))
  );
};

/** What a person chose. Written down, it holds the key as it is. */
export const OwnKey = Schema.Struct({
  provider: ProviderId,
  model: Schema.String.check(Schema.isPattern(/^[\w.-]+$/)),
  key: Schema.RedactedFromValue(Schema.String),
}).check(
  Schema.makeFilter((own) => isKeyOf(own) || "This is no key of the provider"),
);
export type OwnKey = typeof OwnKey.Type;

const requestFor = ({
  provider,
  model,
  key,
}: OwnKey): readonly [string, Record<string, string>] => {
  switch (provider) {
    case "anthropic":
      return [
        `https://api.anthropic.com/v1/models/${model}`,
        {
          "x-api-key": Redacted.value(key),
          "anthropic-version": "2023-06-01",
          "anthropic-dangerous-direct-browser-access": "true",
        },
      ];
    case "google":
      return [
        `https://generativelanguage.googleapis.com/v1beta/models/${model}`,
        { "x-goog-api-key": Redacted.value(key) },
      ];
  }
};

/** Whether the key opens the model. It asks about the model, which is free. */
export const check = Effect.fn("OwnKey.check")(function* (
  own: OwnKey,
): Effect.fn.Return<void, ModelFailed> {
  const [address, headers] = requestFor(own);
  const response = yield* Effect.tryPromise({
    try: (signal) =>
      fetch(address, { headers, signal, referrerPolicy: "no-referrer" }),
    catch: () => failedAs("away"),
  });
  if (!response.ok) return yield* Effect.flip(failureOf(response));
});
