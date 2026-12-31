import { Settings } from "@shikanime-studio/std";
import { Config } from "effect";

/**
 * What Links decides for itself. A variable of the Worker with the name that
 * stands here changes it, without a change to the code.
 */

export const pagePolicy = Config.all({
  /** How many links one page has. */
  mostLinks: Settings.size("PAGE_LINKS_MOST", 50),
  /** How long what Sorties said of a sortie is shown before it is asked again. */
  sortieKnownFor: Settings.span("PAGE_SORTIE_KNOWN_FOR", "5 minutes"),
});

/** What the functions for pages take, each what it needs of it. */
export type PagePolicy = Config.Success<typeof pagePolicy>;
