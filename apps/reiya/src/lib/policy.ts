import { Settings } from "@shikanime-studio/std";
import { Config } from "effect";

/** What Reiya decides for itself, each with the variable that changes it. */

/** What the pages follow. It is read when the app is built. */
export const pagePolicy = Config.all({
  /**
   * How long an answer is kept after its page is left, so that coming back
   * shows it at once. It is then read again behind what is on the screen.
   */
  answersKeptFor: Settings.span("VITE_ANSWERS_KEPT_FOR", "5 minutes"),
  /** For so long a list is new, and not read again. */
  listsNewFor: Settings.span("VITE_LISTS_NEW_FOR", "1 minute"),
  /** The same for someone's sorties, which change in another app. */
  sortiesNewFor: Settings.span("VITE_SORTIES_NEW_FOR", "5 seconds"),
  /** Whether Reiya may use another app, which its server says. */
  accessWithin: Settings.span("VITE_ACCESS_WITHIN", "20 seconds"),
  /** The long edge of a picture that an artist adds, in pixels. */
  pictureEdge: Settings.size("VITE_PICTURE_EDGE", 1400),
  /** How much of it a JPEG keeps. */
  pictureQuality: Settings.share("VITE_PICTURE_QUALITY", 0.8),
  /** What an assistant hears of when it does not say how much. */
  usualCards: Settings.size("VITE_ASSISTANT_CARDS", 30),
});
export type PagePolicy = Config.Success<typeof pagePolicy>;

/** What the Worker shows of all there is. */
export const shownPolicy = Config.all({
  /** As many characters as a page shows: a source knows thousands of them. */
  mostCharacters: Settings.size("CHARACTERS_SHOWN_MOST", 60),
  /** The first ones, which lead to the rest. */
  mostCategories: Settings.size("CATEGORIES_SHOWN_MOST", 8),
  /** How long a search engine may keep the list of pages. */
  sitemapKeptFor: Settings.span("SITEMAP_KEPT_FOR", "1 hour"),
});
export type ShownPolicy = Config.Success<typeof shownPolicy>;

/** What artists may keep here. */
export const merchPolicy = Config.all({
  mostItems: Settings.size("ARTIST_ITEMS_MOST", 100),
  /**
   * The pictures of everybody together. A free database takes 500 MB, and the
   * rest of Reiya is in it too.
   */
  mostPictureBytes: Settings.size("PICTURES_BYTES_MOST", 300_000_000),
  /** So that one person can't take all of it. */
  mostOwnBytes: Settings.size("PICTURES_OWN_BYTES_MOST", 30_000_000),
  /** How long a picture waits for the piece it was added for. */
  pictureWaits: Settings.span("PICTURES_WAIT", "1 day"),
});
export type MerchPolicy = Config.Success<typeof merchPolicy>;

/** How the sources are read. */
export const feedPolicy = Config.all({
  /**
   * How many pages of a source are read in an hour. A page writes some 1,500
   * rows, and all our apps share the 100,000 a day of a free account. All of
   * Wikidata's series and characters take about a week the first time.
   */
  pagesAnHour: Settings.amount("FEED_PAGES_AN_HOUR", 1),
  /** So few that Wikidata answers in seconds: it gives up after a minute. */
  pageSize: Settings.size("FEED_PAGE_SIZE", 200),
  /** How long a source has to answer. */
  patience: Settings.span("FEED_PATIENCE", "55 seconds"),
  /** How long it is kept that a source was read. */
  runsKeptFor: Settings.span("FEED_RUNS_KEPT_FOR", "90 days"),
  /** A reading that says nothing for so long has died. */
  runLasts: Settings.span("FEED_RUN_LASTS", "30 minutes"),
});
export type FeedPolicy = Config.Success<typeof feedPolicy>;
