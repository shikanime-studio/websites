import type { Duration } from "effect";

/** What this package does when the app that asks doesn't say otherwise. */

/** How long an app waits for what someone's sorties say of a thing. */
export const usualAbout: Duration.Input = "5 seconds";

/**
 * How long it waits for what is behind links. Someone waits for a page
 * meanwhile, which has the copy that the app keeps.
 */
export const usualInvitations: Duration.Input = "3 seconds";

/** How long it waits for a sortie. Sorties asks another app what it is about. */
export const usualPlans: Duration.Input = "15 seconds";

/** How long an app waits for Sorties while it sends files. */
export interface FilesPatience {
  readonly list: Duration.Input;
  /** Sorties waits for Transfert in turn. */
  readonly start: Duration.Input;
  readonly finish: Duration.Input;
}
export const usualFiles: FilesPatience = {
  list: "5 seconds",
  start: "25 seconds",
  finish: "10 seconds",
};
