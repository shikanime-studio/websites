import type { AsyncResult as Result } from "effect/reactivity/AsyncResult";
import { Model } from "@shikanime-studio/harness";
import { Cause } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useWords } from "../../i18n/messages";

/** What a provider says that has other words for a picture than for an answer. */
const OwnWords = {
  unpaid: "fill.ended.unpaid",
  missing: "fill.ended.missing",
  unreadable: "fill.ended.unreadable",
  tooLong: "fill.ended.tooLong",
  refused: "ask.ended.refused",
  busy: "ask.ended.busy",
  away: "ask.ended.away",
  signedOut: "ask.ended.signedOut",
  broken: "fill.ended.broken",
} as const satisfies Record<Model.ModelFailed["reason"], string>;

/** Why a part was not filled, and what helps. Null when nothing went wrong. */
export function useFillProblem<A, E>(result: Result<A, E>): string | null {
  const t = useWords();
  if (!AsyncResult.isFailure(result)) return null;
  if (Cause.hasInterruptsOnly(result.cause)) return t("ask.ended.stopped");
  const reason = Cause.squash(result.cause);
  return reason instanceof Model.ModelFailed
    ? t(OwnWords[reason.reason])
    : t("fill.failed");
}
