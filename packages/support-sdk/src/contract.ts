import { NotAuthorized } from "@shikanime-studio/sdk/not-authorized";
import { SignedIn, Visited } from "@shikanime-studio/sdk/session";
import { Schema } from "effect";
import { Rpc, RpcGroup } from "effect/rpc";
import { FeedbackApp } from "./feedback";

/** Accounts did not say who looks after the studio, so nobody is let in. */
export class AdminsUnknown extends Schema.TaggedError<AdminsUnknown>()(
  "AdminsUnknown",
  {},
) {}

/** Who came: someone who looks after the studio, or anyone else. */
export const Part = Schema.Literals(["admin", "visitor"]);

/** Whether someone of the studio is through with it. */
export const FeedbackState = Schema.Literals(["open", "done"]);
export type FeedbackStateType = (typeof FeedbackState)["Type"];

/** What someone wrote, for who reads it. */
export const FeedbackItem = Schema.Struct({
  id: Schema.NonEmptyString,
  app: FeedbackApp,
  message: Schema.String,
  /** Null when they want no answer. */
  replyEmail: Schema.NullOr(Schema.String),
  /** In milliseconds. */
  sentAt: Schema.Number,
  state: FeedbackState,
});
export type FeedbackItemType = (typeof FeedbackItem)["Type"];

const refused = Schema.Union([NotAuthorized, AdminsUnknown]);

/** What the pages of Support ask its server. */
export class SupportRpcs extends RpcGroup.make(
  /** What people wrote, the newest first. For admins alone. */
  Rpc.make("listFeedback", {
    payload: { state: FeedbackState },
    success: Schema.Array(FeedbackItem),
    error: refused,
  }),
  /** Someone is through with it, or not any more. For admins alone. */
  Rpc.make("markFeedback", {
    payload: { id: Schema.NonEmptyString, state: FeedbackState },
    success: Schema.Void,
    error: refused,
  }),
)
  .middleware(SignedIn)
  .add(Rpc.make("getPart", { success: Part }).middleware(Visited)) {}
