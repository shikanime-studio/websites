import type { CommissionStatus } from "./hikari";

/** Astryx Badge variant per lifecycle stage, orange while a shoot is under way. */
export const STATUS_BADGE_VARIANT = {
  requested: "neutral",
  accepted: "neutral",
  scheduled: "orange",
  completed: "orange",
  delivered: "green",
} as const satisfies Record<CommissionStatus, string>;

export function statusVariant(status: CommissionStatus) {
  return STATUS_BADGE_VARIANT[status];
}

/** Where a step stands on the track, seen from the one that is under way. */
export function stepState(
  step: number,
  current: number,
): "done" | "current" | "upcoming" {
  if (step === current) {
    return "current";
  }
  return step < current ? "done" : "upcoming";
}
