import type { SortieStatus } from "./sortie";
import { Day } from "@shikanime-studio/std";
import { dateRange, instantAt, wallTime } from "../planner/zone";

/** Where a sortie is in time: still to come, on its day, or over. */
export type Moment = "after" | "before" | "day";

/** When a sortie is, and for how long. */
interface Dated {
  /** A day, or a day and an hour, on the clocks of `timezone`. */
  readonly startsLocal: string | null;
  readonly timezone: string;
  readonly durationMinutes: number;
}

interface Timed extends Dated {
  /** What it was when it was read. Without a date, that is all there is. */
  readonly status: SortieStatus;
}

/** The end of the day on which it ends, which can be the day after. */
function overAt(startsLocal: string, { timezone, durationMinutes }: Dated) {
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

/** When it is over, in milliseconds. Null until there is a date. */
export const endOf = (sortie: Dated): number | null =>
  sortie.startsLocal !== null && Day.isDay(sortie.startsLocal.slice(0, 10))
    ? overAt(sortie.startsLocal, sortie)
    : null;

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
