import type { Duration } from "effect";

/** What this package does when the app that uses it doesn't say otherwise. */

/** How something is asked again when no answer came. */
export interface Again {
  /** Doubled each time. */
  readonly pause: Duration.Input;
  readonly times: number;
}
/** For a network that comes and goes: after 0.5, 1, 2 and 4 seconds. */
export const usualAgain: Again = { pause: "500 millis", times: 4 };
/** When someone waits for the answer: after 0.3 and 0.6 seconds. */
export const usualAgainSoon: Again = { pause: "300 millis", times: 2 };

/** Bytes that no journal knows are left by a page that closed as it wrote. */
export const usualLeftoverAge: Duration.Input = "1 day";

/** How long a connection to a device stays that nobody uses. */
export const usualIdle: Duration.Input = "10 minutes";

/** For a page that is there and does not answer, as its tab sleeps. */
export const usualRing: Duration.Input = "20 seconds";

/** How long two browsers take to find each other. */
export interface Dialing {
  /** To look for ways to a browser. Those of the same network come at once. */
  readonly look: Duration.Input;
  /** To try them, after both sides know. */
  readonly attempt: Duration.Input;
}
export const usualDialing: Dialing = {
  look: "3 seconds",
  attempt: "15 seconds",
};

/** How a door is kept open. */
export interface Keeping {
  /** Often enough that no router forgets the connection. */
  readonly beat: Duration.Input;
  /** A hidden page has its clock slowed down to once a minute. */
  readonly silence: Duration.Input;
  /** Until the next try, after one that did not even open. */
  readonly soonest: Duration.Input;
  /** A room that stays away is not asked all day by every page that is open. */
  readonly latest: Duration.Input;
}
export const usualKeeping: Keeping = {
  beat: "45 seconds",
  silence: "3 minutes",
  soonest: "1 second",
  latest: "5 minutes",
};
