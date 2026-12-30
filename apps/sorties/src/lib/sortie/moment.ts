import type { SortieKind, SortieStatus } from "./sortie";
import { Day } from "@shikanime-studio/std";
import { dateRange, instantAt, wallTime } from "../planner/zone";

/** Where a sortie is in time: still to come, on its day, or over. */
export type Moment = "after" | "before" | "day";

interface Timed {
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
    // Once, people said that a sortie was done, also without a date.
    return status === "completed" || status === "delivered"
      ? "after"
      : "before";
  }
  if (now < instantAt(`${day}T00:00`, timezone)) return "before";
  return now < overAt(startsLocal, sortie) ? "day" : "after";
}

/**
 * What a sortie is by now. What is kept only says whether it was agreed to and
 * delivered: its date says the rest, so moving the date brings it back.
 */
export function statusAt(
  sortie: Timed & {
    readonly kind: SortieKind;
    /** When the first photos came after the day. */
    readonly deliveryReadyAt?: Date | null;
  },
  now: number,
): SortieStatus {
  const { kind, status, startsLocal, deliveryReadyAt } = sortie;
  // Nobody said yes to a request, however old it is.
  if (status === "requested" || status === "delivered") return status;
  if (momentOf(sortie, now) === "after") {
    return kind === "shoot" && deliveryReadyAt ? "delivered" : "completed";
  }
  return startsLocal === null ? "accepted" : "scheduled";
}

/** The sortie, with what it is by now. */
export const asOf = <S extends Parameters<typeof statusAt>[0]>(
  sortie: S,
  now: number,
): S => ({ ...sortie, status: statusAt(sortie, now) });

/** Whether files that arrive now are the first ones after a shoot. */
export const isFirstDelivery = (
  sortie: Parameters<typeof statusAt>[0],
  now: number,
): boolean =>
  sortie.kind === "shoot" &&
  sortie.status !== "requested" &&
  !sortie.deliveryReadyAt &&
  momentOf(sortie, now) !== "before";
