import type { SortieStatus } from "./sortie";
import { Day } from "@shikanime-studio/std";
import { dateRange, instantAt, wallTime } from "../planner/zone";

/** Where a sortie is in time: still to come, on its day, or over. */
export type Moment = "after" | "before" | "day";

interface Timed {
  /** What it was when it was read. Without a date, that is all there is. */
  readonly status: SortieStatus;
  /** A day, or a day and an hour, on the clocks of `timezone`. */
  readonly startsLocal: string | null;
  readonly timezone: string;
  readonly durationMinutes: number;
}

/** The end of the day on which it ends, which can be the day after. */
function overAt(startsLocal: string, { timezone, durationMinutes }: Timed) {
  const day = startsLocal.slice(0, 10);
  const last = startsLocal.includes("T")
    ? wallTime(
        // One that ends at midnight ends on the day before.
        instantAt(startsLocal, timezone) + durationMinutes * 60_000 - 1,
        timezone,
      ).slice(0, 10)
    : day;
  return instantAt(`${dateRange(last, 2)[1] ?? last}T00:00`, timezone);
}

/**
 * The day begins and ends at midnight there, whatever the hour of the sortie:
 * people meet before it, and stay longer than they said.
 */
export function momentOf(sortie: Timed, now: number): Moment {
  const { status, startsLocal, timezone } = sortie;
  const day = startsLocal?.slice(0, 10) ?? "";
  if (startsLocal === null || !Day.isDay(day)) {
    return status === "over" ? "after" : "before";
  }
  if (now < instantAt(`${day}T00:00`, timezone)) return "before";
  return now < overAt(startsLocal, sortie) ? "day" : "after";
}

/** What a sortie is by now. Moving its date brings it back. */
export function statusAt(sortie: Timed, now: number): SortieStatus {
  if (momentOf(sortie, now) === "after") return "over";
  return sortie.startsLocal === null ? "planning" : "scheduled";
}

/** The sortie, with what it is by now. */
export const asOf = <S extends Timed>(sortie: S, now: number): S => ({
  ...sortie,
  status: statusAt(sortie, now),
});
