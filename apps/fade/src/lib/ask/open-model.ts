import type { Language } from "@shikanime-studio/design/i18n";
import type { Answerer } from "./ask-model";
import type { Ending } from "./chat";
import { BuiltInModel, Model } from "@shikanime-studio/harness";
import { createClientOnlyFn } from "@tanstack/react-start";
import { Cause, Effect, Exit, Option } from "effect";
import { openAccess } from "./access-store";
import { optionsFor } from "./ask-model";

/** Talking with whoever answers, whatever they are asked. */

/** Large, so it comes with the first use, and never to the server. */
export const loadConversation = createClientOnlyFn(
  () => import("@shikanime-studio/harness/conversation"),
);

/** Where a model at a provider is asked, so that the page stays free. */
export const spawn = () =>
  new Worker(new URL("../../workers/thinking.worker.ts", import.meta.url), {
    type: "module",
  });

/** What a conversation needs to know of who answers. */
export const openModel = Effect.fnUntraced(function* (
  answerer: Answerer,
  language: Language,
  seesPictures = false,
) {
  return answerer._tag === "Provider"
    ? {
        ...(yield* openAccess(answerer.account.access)),
        ...{ model: answerer.model, seesPictures },
      }
    : BuiltInModel.make({ ...optionsFor(language), seesPictures });
});

/** How an ask ended, unless it was cut short. */
export const endingOf = (exit: Exit.Exit<unknown, unknown>): Ending => {
  if (Exit.isSuccess(exit)) return "done";
  if (Cause.hasInterruptsOnly(exit.cause)) return "stopped";
  const failure = Option.getOrNull(Cause.findErrorOption(exit.cause));
  return failure instanceof Model.ModelFailed ? failure.reason : "broken";
};
