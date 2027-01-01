import type { Answerer } from "./answerer";
import type { Answering, OpenOptions } from "./answering";
import type { Ending } from "./chat";
import { Model } from "@shikanime-studio/harness";
import { createClientOnlyFn } from "@tanstack/react-start";
import { Cause, Effect, Exit, Option } from "effect";
import { answeringOf } from "./own-answering";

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

/** How an ask ends when nothing that is on has who was to answer. */
export const nobody = new Model.ModelFailed({
  ...{ reason: "missing", message: "Nothing that is on can answer" },
});

/** What a conversation needs to know of who answers, from the module it is of. */
export const openModel = (
  modules: readonly Answering[],
  answerer: Answerer,
  options: OpenOptions,
) => {
  const id = answeringOf(answerer);
  const module = modules.find((one) => one.id === id);
  return module ? module.open(answerer, options) : Effect.fail(nobody);
};

/** How an ask ended, unless it was cut short. */
export const endingOf = (exit: Exit.Exit<unknown, unknown>): Ending => {
  if (Exit.isSuccess(exit)) return "done";
  if (Cause.hasInterruptsOnly(exit.cause)) return "stopped";
  const failure = Option.getOrNull(Cause.findErrorOption(exit.cause));
  return failure instanceof Model.ModelFailed ? failure.reason : "broken";
};
