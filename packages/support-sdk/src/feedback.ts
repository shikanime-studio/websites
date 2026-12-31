import type { SiteName } from "@shikanime-studio/sdk/site";
import { Email } from "@shikanime-studio/email";
import { TooFast } from "@shikanime-studio/sdk/too-fast";
import { Schema, Struct } from "effect";
import { Rpc, RpcGroup } from "effect/rpc";

/**
 * What people think of an app, sent from any of its pages. Support keeps it for
 * all of them. Nobody has to be signed in, as who can't get in has the most to
 * tell.
 */

/** Where Support answers the calls below. */
export const feedbackPath = "/rpc/feedback";

/** How long it may be, in characters. */
export const longestFeedback = 2000;

export const FeedbackMessage = Schema.Trim.check(
  Schema.isMinLength(1),
  Schema.isMaxLength(longestFeedback),
);

/** Each app that people can write about, and Support for the whole studio. */
const subjects = {
  accounts: true,
  boites: true,
  fade: true,
  reiya: true,
  sorties: true,
  support: true,
  transfert: true,
} as const satisfies Record<SiteName, true>;

export const FeedbackApp = Schema.Literals(Struct.keys(subjects));

/** Where someone wants the answer. */
export const ReplyEmail = Email.Address;

/** As much was sent today as is read in a day. */
export class FeedbackFull extends Schema.TaggedError<FeedbackFull>()(
  "FeedbackFull",
  {},
) {}

/** What the page of every app may ask, whoever is there. */
export class FeedbackRpcs extends RpcGroup.make(
  Rpc.make("sendFeedback", {
    payload: {
      app: FeedbackApp,
      message: FeedbackMessage,
      /** Null when they want no answer. */
      replyEmail: Schema.NullOr(ReplyEmail),
    },
    success: Schema.Void,
    error: Schema.Union([FeedbackFull, TooFast]),
  }),
) {}
