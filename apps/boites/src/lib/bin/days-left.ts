import type { PagePolicy } from "../policy";
import { Duration } from "effect";

/** Whole days until something is erased, counting the one that has begun. */
export const daysLeft = (
  deletedAt: number,
  { now, binKeptFor }: Pick<PagePolicy, "binKeptFor"> & { now: number },
): number => {
  const passed = Duration.toDays(Duration.millis(Math.max(0, now - deletedAt)));
  return Math.max(0, Math.ceil(Duration.toDays(binKeptFor) - passed));
};
