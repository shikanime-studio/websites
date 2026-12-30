import type { MessageKey } from "../../i18n/messages";
import { Model, SignIn } from "@shikanime-studio/harness";
import { Cause, Option, Schema } from "effect";
import { NotKept } from "./own-key";

/** Why there is no key: what was typed, the sign-in, or the provider. */
export const problemOf = (cause: Cause.Cause<unknown>): MessageKey => {
  const failure = Option.getOrNull(Cause.findErrorOption(cause));
  if (failure instanceof NotKept) return "ask.key.notKept";
  if (failure instanceof SignIn.SignInFailed) {
    return `ask.signIn.${failure.reason}`;
  }
  if (Schema.isSchemaError(failure)) return "ask.key.wrong";
  if (!(failure instanceof Model.ModelFailed)) return "ask.key.broken";
  switch (failure.reason) {
    case "refused":
    case "unpaid":
    case "busy":
    case "away":
      return `ask.ended.${failure.reason}`;
    case "missing":
      return "ask.key.missing";
    default:
      return "ask.key.broken";
  }
};
