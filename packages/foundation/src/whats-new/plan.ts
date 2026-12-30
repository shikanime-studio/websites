import type { Said } from "./change";

/** What is being made, and what comes after it. */
export const stages = ["now", "next"] as const;

export type Stage = (typeof stages)[number];

/**
 * Something that people will get. It says what they will be able to do, and no
 * day. Once it is out it leaves the list, and is a `Change`.
 */
export interface Plan {
  readonly stage: Stage;
  readonly words: Said;
}

/** The plans of a stage, in their order. */
export const plansIn = (plans: readonly Plan[], stage: Stage) =>
  plans.filter((plan) => plan.stage === stage);
