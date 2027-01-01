import { Settings } from "@shikanime-studio/std";
import { Config, Effect } from "effect";
import * as fc from "fast-check";
import {
  calendarPolicy,
  dayHours,
  livePolicy,
  pagePolicy,
  peoplePolicy,
  roomPolicy,
} from "../lib/policy";

/** What Sorties follows when it is told nothing. */
export const usual = Effect.runSync(
  Settings.decided({})(
    Config.all({
      calendar: calendarPolicy,
      live: livePolicy,
      page: pagePolicy,
      people: peoplePolicy,
      room: roomPolicy,
    }),
  ),
);

/** The hours of a day that may be looked at, and how finely. */
export const hours = fc
  .record({
    ends: fc.uniqueArray(
      fc.integer({ min: dayHours.minimum, max: dayHours.maximum }),
      { minLength: 2, maxLength: 2 },
    ),
    slotMinutes: fc.constantFrom(
      10 as const,
      15 as const,
      30 as const,
      60 as const,
    ),
  })
  .map(({ ends, slotMinutes }) => ({
    dayStarts: Math.min(...ends),
    dayEnds: Math.max(...ends),
    slotMinutes,
  }));
