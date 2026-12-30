import type { ModelFailed } from "./model";
import { Effect, Redacted, Schema } from "effect";
import { failedAs, failureOf } from "./internal/answer-status";

/**
 * A model that runs at a provider, with a key that the person got there. The page
 * talks to the provider itself: no server of ours is told of the key.
 */

export const ProviderId = Schema.Literals([
  "anthropic",
  "google",
  "openrouter",
]);
export type ProviderId = typeof ProviderId.Type;

/** A provider that answers pages, and those of its models that fit here. */
export interface Provider {
  readonly name: string;
  /** Who runs it, and is sent what is asked. */
  readonly company: string;
  /** Where a person gets a key, or sees the one that a sign-in made. */
  readonly keysAt: string;
  /** Whether a sign-in gives the key, as in `SignIn`, or the person types it. */
  readonly hasSignIn: boolean;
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
    hasSignIn: false,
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
    hasSignIn: false,
    // Google moves these on to its newest by itself.
    models: [
      { id: "gemini-flash-lite-latest", name: "Gemini Flash-Lite" },
      { id: "gemini-flash-latest", name: "Gemini Flash" },
      { id: "gemini-pro-latest", name: "Gemini Pro" },
    ],
  },
  openrouter: {
    name: "OpenRouter",
    company: "OpenRouter",
    keysAt: "https://openrouter.ai/settings/keys",
    hasSignIn: true,
    models: [
      // Any of those that cost nothing, so it works without credit.
      { id: "openrouter/free", name: "Free Models Router" },
      { id: "~openai/gpt-luna-latest", name: "GPT Luna" },
      { id: "~google/gemini-flash-latest", name: "Gemini Flash" },
    ],
  },
};

/** What a header can hold. */
const KeyText = /^[\w.-]{20,300}$/;

const starts: Readonly<Record<ProviderId, string>> = {
  // A token of a Claude subscription is no key, and not meant for other apps.
  anthropic: "sk-ant-api",
  google: "",
  openrouter: "sk-or-",
};

const isKeyOf = ({
  provider,
  key,
}: {
  readonly provider: ProviderId;
  readonly key: Redacted.Redacted;
}): boolean => {
  const text = Redacted.value(key);
  return KeyText.test(text) && text.startsWith(starts[provider]);
};

/** What a person chose. Written down, it holds the key as it is. */
export const OwnKey = Schema.Struct({
  provider: ProviderId,
  model: Schema.String.check(Schema.isPattern(/^[\w.~/:-]+$/)),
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
    case "openrouter":
      // It says nothing of one model for one key, only whether the key is good.
      return [
        "https://openrouter.ai/api/v1/key",
        { authorization: `Bearer ${Redacted.value(key)}` },
      ];
  }
};

/** Whether the key opens the model. It only asks about them, which is free. */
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
