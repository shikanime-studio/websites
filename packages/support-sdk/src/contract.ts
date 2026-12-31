import { NotAuthorized } from "@shikanime-studio/sdk/not-authorized";
import { SignedIn, Visited } from "@shikanime-studio/sdk/session";
import { TooFast } from "@shikanime-studio/sdk/too-fast";
import { Schema } from "effect";
import { Rpc, RpcGroup } from "effect/rpc";
import { FeedbackApp, FeedbackMessage, TicketId } from "./feedback";

/** Accounts did not say who may treat tickets, so nobody is let in. */
export class RolesUnknown extends Schema.TaggedError<RolesUnknown>()(
  "RolesUnknown",
  {},
) {}

/** There is no such ticket, or not for who asks. */
export class NoTicket extends Schema.TaggedError<NoTicket>()("NoTicket", {}) {}

/** Who wrote it has no account, so an answer here would reach nobody. */
export class NoAccount extends Schema.TaggedError<NoAccount>()(
  "NoAccount",
  {},
) {}

/** Who came: someone who may treat tickets, or anyone else. */
export const Part = Schema.Literals(["helper", "visitor"]);

/** For whom a ticket is opened: who wrote it, or who treats it. */
export const Side = Schema.Literals(["writer", "helper"]);
export type SideType = (typeof Side)["Type"];

/** `open` waits for the studio, and `answered` for who wrote it. */
export const TicketState = Schema.Literals(["open", "answered", "closed"]);
export type TicketStateType = (typeof TicketState)["Type"];

/** Someone who may treat tickets, by their id in Accounts. */
export const Helper = Schema.Struct({
  id: Schema.NonEmptyString,
  name: Schema.String,
});
export type HelperType = (typeof Helper)["Type"];

/** A ticket as it stands in a list. */
export const TicketLine = Schema.Struct({
  id: TicketId,
  app: FeedbackApp,
  /** How the first message begins. */
  title: Schema.String,
  state: TicketState,
  /** Who wrote it. Null without an account. */
  writer: Schema.NullOr(Schema.String),
  /** Who looks after it, if someone does. */
  helper: Schema.NullOr(Helper),
  /** When something was last written or changed, in milliseconds. */
  changedAt: Schema.Number,
});
export type TicketLineType = (typeof TicketLine)["Type"];

export const TicketMessage = Schema.Struct({
  id: Schema.NonEmptyString,
  side: Side,
  /** Who wrote it. Null without an account. */
  author: Schema.NullOr(Schema.String),
  message: Schema.String,
  /** In milliseconds. */
  sentAt: Schema.Number,
});
export type TicketMessageType = (typeof TicketMessage)["Type"];

/** How who wrote a ticket hears of an answer. */
export const Reach = Schema.Union([
  /** Here, and in the bell of every app. */
  Schema.TaggedStruct("Account", {}),
  Schema.TaggedStruct("Email", { email: Schema.String }),
  /** They left nothing to answer to. */
  Schema.TaggedStruct("Nowhere", {}),
]);

export const Ticket = Schema.Struct({
  ...TicketLine.fields,
  reach: Reach,
  messages: Schema.Array(TicketMessage),
});
export type TicketType = (typeof Ticket)["Type"];

/** Which tickets, by who looks after them. */
export const Whose = Schema.Literals(["anyone", "me", "nobody"]);
export type WhoseType = (typeof Whose)["Type"];

const refused = Schema.Union([NotAuthorized, RolesUnknown]);
const ofTicket = Schema.Union([NotAuthorized, RolesUnknown, NoTicket]);
const one = { id: TicketId, as: Side };

/** What the pages of Support ask its server. */
export class SupportRpcs extends RpcGroup.make(
  /** The tickets of who asks, the last changed first. */
  Rpc.make("listOwnTickets", { success: Schema.Array(TicketLine) }),
  /** Everyone's, for helpers. */
  Rpc.make("listTickets", {
    payload: { state: TicketState, whose: Whose },
    success: Schema.Array(TicketLine),
    error: refused,
  }),
  Rpc.make("getTicket", { payload: one, success: Ticket, error: ofTicket }),
  /** Writes in it, and opens it again if it was closed. */
  Rpc.make("answerTicket", {
    payload: { ...one, message: FeedbackMessage },
    success: Schema.Void,
    error: Schema.Union([
      NotAuthorized,
      RolesUnknown,
      NoTicket,
      NoAccount,
      TooFast,
    ]),
  }),
  /** Both sides can close it, and open it again. */
  Rpc.make("settleTicket", {
    payload: { ...one, state: Schema.Literals(["open", "closed"]) },
    success: Schema.Void,
    error: ofTicket,
  }),
  /** Everyone whose role in Accounts lets them treat tickets. */
  Rpc.make("listHelpers", { success: Schema.Array(Helper), error: refused }),
  /** Says who looks after it, or nobody. */
  Rpc.make("assignTicket", {
    payload: { id: TicketId, helper: Schema.NullOr(Schema.NonEmptyString) },
    success: Schema.Void,
    error: ofTicket,
  }),
)
  .middleware(SignedIn)
  .add(Rpc.make("getPart", { success: Part }).middleware(Visited)) {}
