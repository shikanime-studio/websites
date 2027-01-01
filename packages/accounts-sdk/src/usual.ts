import type { Duration } from "effect";

/** What this package does when the app that asks doesn't say otherwise. */

/** How long an app waits for Accounts. */
export interface Patience {
  /** For one answer. */
  readonly call: Duration.Input;
  /** For all of it, asking again with a new token included. */
  readonly whole: Duration.Input;
}

/** Someone waits for a page, which has the copy that the app keeps. */
export const usualPatience: Patience = {
  call: "3 seconds",
  whole: "4 seconds",
};

/** Nobody waits for news to be told. */
export const usualTelling: Patience = {
  call: "10 seconds",
  whole: "10 seconds",
};

export interface PeoplePatience {
  /** Someone is typing, and has the people they know meanwhile. */
  readonly find: Duration.Input;
  readonly invite: Duration.Input;
}
export const usualPeople: PeoplePatience = {
  find: "3 seconds",
  invite: "5 seconds",
};

/** Accounts tells every app before it answers, and waits 5 seconds for each. */
export const usualEnding: Duration.Input = "10 seconds";

/** They wait for it, with a window open. */
export const usualChoosing: Duration.Input = "10 seconds";
