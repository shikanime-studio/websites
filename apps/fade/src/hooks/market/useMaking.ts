import type { Trouble } from "../../lib/effects/own-effects";
import type { Making } from "../../lib/market/checks";
import type { Tried } from "../../lib/plugins/tried";
import { useAtomValue } from "@effect/atom-react";
import { Cause, Option } from "effect";
import { isFailure, isSuccess } from "effect/reactivity/AsyncResult";
import { triedEffectAtom } from "../../lib/plugins/tried-atoms";

const isTrouble = (error: object): error is Trouble =>
  "kind" in error && "message" in error;

/** Whether an effect was made, which is in the seal and on this device. */
export function useMaking(tried: Tried): {
  readonly making: Making;
  readonly trouble: Trouble | null;
} {
  const made = useAtomValue(triedEffectAtom(tried));
  if (isSuccess(made)) return { making: "made", trouble: null };
  if (!isFailure(made)) return { making: "waiting", trouble: null };
  const error = Option.getOrNull(Cause.findErrorOption(made.cause));
  return {
    making: "failed",
    trouble: error !== null && isTrouble(error) ? error : null,
  };
}
