import type { Plan } from "../lib/types";
import { useAtomValue } from "@effect/atom-react";
import { getOrElse, isInitial } from "effect/reactivity/AsyncResult";
import { planAtom } from "../lib/atoms";
import { planWith } from "../lib/changes";
import { useChanges } from "../lib/outbox";

/** The plan of a sortie, with what was changed on this device on top. */
export function usePlan(token: string): {
  readonly plan: Plan | null;
  /** Not until there is an answer, or a copy on this device. */
  readonly isKnown: boolean;
} {
  const read = useAtomValue(planAtom(token));
  const plan = getOrElse(read, () => null);
  const changes = useChanges();
  return {
    plan: plan && planWith(token, plan, changes),
    isKnown: !isInitial(read),
  };
}
