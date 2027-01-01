import { Settings } from "@shikanime-studio/std";
import { Config } from "effect";

/** What Accounts decides for itself, each with the variable that changes it. */

/** What the pages follow. It is read when the app is built. */
export const pagePolicy = Config.all({
  /**
   * How long an answer is kept after its page is left, so that coming back
   * shows it at once. It is then read again behind what is on the screen.
   */
  answersKeptFor: Settings.span("VITE_ANSWERS_KEPT_FOR", "5 minutes"),
  /** For so long an answer is new, and not read again. */
  answersNewFor: Settings.span("VITE_ANSWERS_NEW_FOR", "5 seconds"),
  /** How many people are shown at once. The search finds the others. */
  mostPeople: Settings.size("VITE_PEOPLE_MOST", 50),
  /** Long enough that a word is asked for once, not letter by letter. */
  typingPause: Settings.span("VITE_TYPING_PAUSE", "250 millis"),
  /** Long enough that a word is written down once, in the history. */
  historyPause: Settings.span("VITE_HISTORY_PAUSE", "300 millis"),
  /** How long the prompt to sign in stays away once it was closed. */
  promptRestsFor: Settings.span("VITE_PROMPT_RESTS_FOR", "7 days"),
  /** How long a first visit waits for the worker that shows news. */
  workerPatience: Settings.span("VITE_WORKER_PATIENCE", "10 seconds"),
  /** How often a page asks whether a payment has arrived. */
  paymentAskedEvery: Settings.span("VITE_PAYMENT_ASKED_EVERY", "3 seconds"),
  /** After this it asks no more. Stripe mostly needs seconds. */
  paymentPatience: Settings.span("VITE_PAYMENT_PATIENCE", "1 minute"),
  /** From this share of a limit on, it is worth a look. */
  nearlyFull: Settings.share("VITE_NEARLY_FULL", 0.9),
  /** What an assistant hears of when it does not say how much. */
  usualNews: Settings.size("VITE_ASSISTANT_NEWS", 30),
});
export type PagePolicy = Config.Success<typeof pagePolicy>;

export const newsPolicy = Config.all({
  /** News is dropped after this, read or not. */
  keptFor: Settings.span("NEWS_KEPT_FOR", "90 days"),
  /** What a page shows. Older news is still there, and is left out. */
  mostShown: Settings.size("NEWS_SHOWN_MOST", 50),
});
export type NewsPolicy = Config.Success<typeof newsPolicy>;

export const emailPolicy = Config.all({
  /** How many emails someone gets in 24 hours. The rest is in the bell. */
  mostEmails: Settings.amount("NEWS_EMAILS_MOST", 20),
  /** How many are sent at once. */
  emailsTogether: Settings.size("NEWS_EMAILS_TOGETHER", 5),
});
export type EmailPolicy = Config.Success<typeof emailPolicy>;

export const pushPolicy = Config.all({
  /** How long a push service keeps a message for a device that is off. */
  waitsFor: Settings.span("PUSH_WAITS_FOR", "1 day"),
  /** How long a push service has to take a message. */
  patience: Settings.span("PUSH_PATIENCE", "10 seconds"),
  /** How many devices are told at once. */
  devicesTogether: Settings.size("PUSH_TOGETHER", 5),
  /** How long a header holds. A push service refuses more than a day. */
  headerHoldsFor: Settings.span("PUSH_HEADER_HOLDS_FOR", "12 hours"),
});
export type PushPolicy = Config.Success<typeof pushPolicy>;

export const peoplePolicy = Config.all({
  /** As many as someone reads. More letters find the others. */
  mostFound: Settings.size("PEOPLE_FOUND_MOST", 8),
});
export type PeoplePolicy = Config.Success<typeof peoplePolicy>;

export const creditPolicy = Config.all({
  /** What a page shows. Older entries are still there. */
  mostShown: Settings.size("CREDIT_SHOWN_MOST", 20),
  /** How long Stripe has to start a payment. */
  stripePatience: Settings.span("STRIPE_PATIENCE", "10 seconds"),
  /** How far apart the clocks may be, as in Stripe's own libraries. */
  stripeClocksApart: Settings.span("STRIPE_CLOCKS_APART", "5 minutes"),
});
export type CreditPolicy = Config.Success<typeof creditPolicy>;

/** How long what someone allowed a program goes on. */
export const programPolicy = Config.all({
  /**
   * Two programs on a computer may renew the same sign-in side by side. For so
   * long the later one hears the same answer, over having both signed out.
   */
  renewTogether: Settings.span("PROGRAMS_RENEW_TOGETHER", "30 seconds"),
  /** How long a program has to come for what was just allowed. */
  codeHoldsFor: Settings.span("PROGRAMS_CODE_HOLDS_FOR", "10 minutes"),
  /** Then it renews its access by itself. */
  accessHoldsFor: Settings.span("PROGRAMS_ACCESS_HOLDS_FOR", "1 hour"),
  /** Someone who does not use it for so long signs in again. */
  signInHoldsFor: Settings.span("PROGRAMS_SIGN_IN_HOLDS_FOR", "30 days"),
});
export type ProgramPolicy = Config.Success<typeof programPolicy>;

/** What Accounts signs for the other apps, each for the call after it. */
export const tokenPolicy = Config.all({
  usageHoldsFor: Settings.span("USAGE_TOKEN_HOLDS_FOR", "1 minute"),
  /** How long an app has to say what someone uses of it. */
  usagePatience: Settings.span("USAGE_PATIENCE", "5 seconds"),
});
export type TokenPolicy = Config.Success<typeof tokenPolicy>;
