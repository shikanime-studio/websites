import type { MessageKey } from "../../i18n/messages";
import { Model, SignIn } from "@shikanime-studio/harness";
import { Cause, Option } from "effect";
import { NotKept } from "./access-store";

/** Why nobody is signed in: the browser, the sign-in, or the provider. */
export const problemOf = (cause: Cause.Cause<unknown>): MessageKey => {
  const failure = Option.getOrNull(Cause.findErrorOption(cause));
  if (failure instanceof NotKept) return "ask.signIn.notKept";
  if (failure instanceof SignIn.SignInFailed) {
    return `ask.signIn.${failure.reason}`;
  }
  if (!(failure instanceof Model.ModelFailed)) return "ask.signIn.broken";
  switch (failure.reason) {
    case "refused":
    case "unpaid":
    case "busy":
    case "away":
      return `ask.ended.${failure.reason}`;
    default:
      return "ask.signIn.broken";
  }
};
