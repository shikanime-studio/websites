import type { Lifetime } from "@shikanime-studio/transfert-sdk/details";
import { Settings } from "@shikanime-studio/std";
import { LifetimeSchema } from "@shikanime-studio/transfert-sdk/details";
import { Config, Schema } from "effect";

/** What Transfert decides for itself, each with the variable that changes it. */

const LifetimeFromText = Schema.NumberFromString.pipe(
  Schema.decodeTo(LifetimeSchema),
);
/** The days that files stay: one of those that a link can have. */
const lifetime = (name: string, usual: Lifetime) =>
  Config.schema(LifetimeFromText, name).pipe(Config.withDefault(usual));

/** What the pages follow. It is read when the app is built. */
export const pagePolicy = Config.all({
  /** How long the server has to answer. */
  answersWithin: Settings.span("VITE_ANSWERS_WITHIN", "30 seconds"),
  /** How long it has to make a link, while files wait to be sent. */
  reservedWithin: Settings.span("VITE_RESERVED_WITHIN", "15 seconds"),
  /** How long a file may take besides its bytes. */
  storedWithin: Settings.span("VITE_STORED_WITHIN", "15 seconds"),
  /** The slowest connection that is waited for, in bytes per second. */
  slowestUpload: Settings.size("VITE_SLOWEST_UPLOAD", 16 * 1024),
  /**
   * How long one sending may take. Each request has a time of its own, which
   * goes by the size of the file.
   */
  sentWithin: Settings.span("VITE_SENT_WITHIN", "1 day"),
  /** Larger pictures of Boites are not read just to show them small. */
  largestShown: Settings.size("VITE_LARGEST_SHOWN", 10 * 1024 * 1024),
  /** How long files of another app wait for who does not send them. */
  handedFor: Settings.span("VITE_HANDED_FOR", "1 day"),
  /**
   * How long that app can hear what became of them: the longest that a link
   * lasts, with some room.
   */
  outcomeFor: Settings.span("VITE_OUTCOME_FOR", "40 days"),
});
export type PagePolicy = Config.Success<typeof pagePolicy>;

export const emailPolicy = Config.all({
  /** Emails that someone sends in 24 hours. */
  mostEmails: Settings.amount("EMAILS_A_DAY_MOST", 50),
  /** Emails that are on their way at once. */
  emailsTogether: Settings.size("EMAILS_TOGETHER", 5),
});
export type EmailPolicy = Config.Success<typeof emailPolicy>;

/** What Boites keeps for links, once they go. */
export const letGoPolicy = Config.all({
  /** The links that it is asked about. Others wait for the next that go. */
  mostLetGo: Settings.size("LET_GO_MOST", 10),
  /** How many of them at once. */
  letGoTogether: Settings.size("LET_GO_TOGETHER", 5),
  /** How long it has for each. Someone waits, and another time does as well. */
  letGoWithin: Settings.span("LET_GO_WITHIN", "5 seconds"),
});
export type LetGoPolicy = Config.Success<typeof letGoPolicy>;

/** The files that come by a request. */
export const requestPolicy = Config.all({
  /** How many days they stay once they are all there. */
  keptInDays: lifetime("RECEIVED_KEPT_DAYS", 30),
  /** Enough to send them, for files that may never be whole. */
  unfinishedInDays: lifetime("UNFINISHED_KEPT_DAYS", 1),
});
export type RequestPolicy = Config.Success<typeof requestPolicy>;

/** How long a browser remembers which pages of other apps may ask. */
export const allowedPolicy = Config.all({
  /** To read a link. */
  readingFor: Settings.span("READING_ALLOWED_FOR", "2 hours"),
  /** To send files: it asks once a day, and not before each file. */
  sendingFor: Settings.span("SENDING_ALLOWED_FOR", "1 day"),
});
export type AllowedPolicy = Config.Success<typeof allowedPolicy>;
