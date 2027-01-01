import type { ModelFailed } from "./model";
import { Effect, Redacted, Schema } from "effect";
import { failedAs } from "./internal/answer-status";
import { freeRouter, modelsOf } from "./internal/provider-lists";

/**
 * A model that runs at a provider, with the key that a sign-in there gave. The page
 * talks to the provider itself: no server of ours is told of the key.
 */

/** Those that people can sign in at. None takes a key that was copied. */
export const ProviderId = Schema.Literals(["openrouter", "huggingface"]);
export type ProviderId = typeof ProviderId.Type;

/** A provider that answers pages, and those of its models that fit here. */
export interface Provider {
  readonly name: string;
  /** Who runs it, and is sent what is asked. */
  readonly company: string;
  /** Where a person sees what the sign-in gave, and can end it. */
  readonly keysAt: string;
  /** The first is the one to begin with. `models` tells of all others. */
  readonly models: readonly [ModelChoice, ...ReadonlyArray<ModelChoice>];
}

export interface ModelChoice {
  readonly id: string;
  readonly name: string;
  /** Whether the provider wants nothing for it. */
  readonly isFree?: boolean;
  /** Whether it can be shown pictures, as far as the provider says. */
  readonly seesPictures?: boolean;
}

export const providers: Readonly<Record<ProviderId, Provider>> = {
  openrouter: {
    name: "OpenRouter",
    company: "OpenRouter",
    keysAt: "https://openrouter.ai/settings/keys",
    models: [
      // Any of those that cost nothing, so it works without credit.
      freeRouter,
      { id: "~openai/gpt-luna-latest", name: "GPT Luna", seesPictures: true },
      {
        ...{ id: "~google/gemini-flash-latest", name: "Gemini Flash" },
        seesPictures: true,
      },
    ],
  },
  huggingface: {
    name: "Hugging Face",
    company: "Hugging Face",
    keysAt: "https://huggingface.co/settings/connected-applications",
    models: [
      { id: "openai/gpt-oss-120b", name: "gpt-oss-120b" },
      { id: "deepseek-ai/DeepSeek-V4.1-Flash", name: "DeepSeek-V4.1-Flash" },
      { id: "Qwen/Qwen4-35B-A3B", name: "Qwen4-35B-A3B" },
    ],
  },
};

/** What a header can hold. What a sign-in gives can be long. */
const KeyText = /^[\w.-]{20,4000}$/;

const starts: Readonly<Record<ProviderId, string>> = {
  openrouter: "sk-or-",
  huggingface: "hf_",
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

const isKey = Schema.makeFilter(
  (access: {
    readonly provider: ProviderId;
    readonly key: Redacted.Redacted;
  }) => isKeyOf(access) || "This is no key of the provider",
);

/** The key to all models of a provider. Written down, it holds it as it is. */
export const Access = Schema.Struct({
  provider: ProviderId,
  key: Schema.RedactedFromValue(Schema.String),
}).check(isKey);
export type Access = typeof Access.Type;

/** How a provider names a model. */
export const ModelId = Schema.String.check(Schema.isPattern(/^[\w.~/:-]+$/));

/** What a person chose. Written down, it holds the key as it is. */
export const OwnKey = Schema.Struct({
  ...Access.fields,
  model: ModelId,
  /** As `ModelChoice` has it. Pi decides when it is left out. */
  seesPictures: Schema.optionalKey(Schema.Boolean),
}).check(isKey);
export type OwnKey = typeof OwnKey.Type;

/** The models that a provider has now, of those that can use tools. */
export const models = Effect.fn("OwnKey.models")(function* (
  access: Access,
): Effect.fn.Return<readonly ModelChoice[], ModelFailed> {
  const found = yield* modelsOf(access);
  if (found.length === 0) return yield* Effect.fail(failedAs("unreadable"));
  return found;
});
