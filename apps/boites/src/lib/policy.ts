import { Settings } from "@shikanime-studio/std";
import { Config } from "effect";

/** What Boites decides for itself, each with the variable that changes it. */

const GiB = 1024 ** 3;

/**
 * What the pages follow, and the Worker with them. It is read when the app is
 * built, so both always have the same.
 */
export const pagePolicy = Config.all({
  /** How long something deleted can still be had back. */
  binKeptFor: Settings.span("VITE_BIN_KEPT_FOR", "30 days"),
  /** What a search shows. Another word finds the rest. */
  mostFound: Settings.size("VITE_FOUND_MOST", 100),
  /** Bytes that the copies of files take in one browser. */
  copiesRoom: Settings.amount("VITE_COPIES_ROOM_BYTES", 4 * GiB),
  /** How often it is looked at what has arrived, while there is more to send. */
  progressEvery: Settings.span("VITE_PROGRESS_EVERY", "1 second"),
});
export type PagePolicy = Config.Success<typeof pagePolicy>;

/** What only the Worker follows. */
export const workerPolicy = Config.all({
  /** How long a pass works. Whoever asks for the next one is checked again. */
  passLasts: Settings.span("PASS_LASTS", "10 minutes"),
  /** Changes in one answer. */
  mostChanges: Settings.size("CHANGES_MOST", 500),
  /** Deletions in one answer. */
  mostDeletions: Settings.size("DELETIONS_MOST", 200),
  /**
   * How often something is put back when its name or its folder was taken in
   * between, which can't go on forever.
   */
  putBackTries: Settings.size("PUT_BACK_TRIES", 10),
  /** After this an upload was given up. */
  uploadGivenUpAfter: Settings.span("UPLOAD_GIVEN_UP_AFTER", "2 days"),
  /** How long an upload that arrived is remembered, to be asked for again. */
  uploadKeptFor: Settings.span("UPLOAD_KEPT_FOR", "30 days"),
  /** A Worker has a time to live. What is left waits for the next day. */
  cleaningRounds: Settings.size("CLEANING_ROUNDS", 20),
  /** Contents that are erased in one go from storages that people brought. */
  mostErasedElsewhere: Settings.size("ERASED_ELSEWHERE_MOST", 20),
  /** Uploads that are given up in one go. */
  mostGivenUp: Settings.size("GIVEN_UP_MOST", 50),
  /** A Worker of the free plan can ask others 50 things each time it runs. */
  mostCharged: Settings.size("CHARGED_MOST", 20),
  /** Credit has to last this long, so that files don't outlive it in a day. */
  creditLasts: Settings.span("CREDIT_LASTS", "30 days"),
  /** Files that Google is asked to erase at once. */
  googleTogether: Settings.size("GOOGLE_TOGETHER", 4),
  /** How long a page waits to hear whether Google still lets us in. */
  googlePatience: Settings.span("GOOGLE_PATIENCE", "2 seconds"),
});

/** What the functions of the store take. */
export type StorePolicy = Config.Success<typeof workerPolicy> &
  Pick<PagePolicy, "binKeptFor">;
