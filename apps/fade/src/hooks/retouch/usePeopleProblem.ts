import type { AsyncResult as Result } from "effect/reactivity/AsyncResult";
import { useAtomValue } from "@effect/atom-react";
import { NothingAround } from "@shikanime-studio/images/filler";
import { PeopleError } from "@shikanime-studio/people";
import { Cause } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useWords } from "../../i18n/messages";
import { hasNoGpuAtom } from "../../lib/photos/gallery-atoms";
import { hasPeopleAtom } from "../../lib/plugins/plugin-atoms";

/** Why nobody can be found right now, or that something still looks for them. */
export function usePeopleProblem<A, E>(result: Result<A, E>) {
  const t = useWords();
  const isOn = useAtomValue(hasPeopleAtom);
  const hasNoGpu = useAtomValue(hasNoGpuAtom);
  const isReady = isOn && !hasNoGpu && !result.waiting;

  const failure = () => {
    if (!AsyncResult.isFailure(result)) return null;
    const reason = Cause.squash(result.cause);
    if (reason instanceof PeopleError.ModelUnavailable) {
      return t("people.noModel");
    }
    return reason instanceof NothingAround
      ? t("retouch.nothingAround")
      : t("people.failed");
  };
  const problem = () => {
    if (!isOn) return t("people.off");
    if (hasNoGpu) return t("people.noGpu");
    return result.waiting ? t("people.finding") : failure();
  };
  return { problem: problem(), isReady };
}
