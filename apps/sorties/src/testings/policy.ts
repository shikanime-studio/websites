import { Settings } from "@shikanime-studio/std";
import { Config, Effect } from "effect";
import * as fc from "fast-check";
import {
  calendarPolicy,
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
    dayStarts: fc.integer({ min: 0, max: 20 }),
    length: fc.integer({ min: 1, max: 23 }),
    slotMinutes: fc.constantFrom(
      10 as const,
      15 as const,
      30 as const,
      60 as const,
    ),
  })
  .map(({ dayStarts, length, slotMinutes }) => ({
    dayStarts,
    dayEnds: Math.min(23, dayStarts + length),
    slotMinutes,
  }));
