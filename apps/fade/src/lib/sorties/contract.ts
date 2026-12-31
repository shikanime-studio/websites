import {
  AccountsAway,
  NotAllowed,
} from "@shikanime-studio/foundation/access/contract";
import { SignedIn } from "@shikanime-studio/sdk/session";
import { NotConnected } from "@shikanime-studio/sorties-sdk/contract";
import {
  SortieChoiceSchema,
  StartedSchema,
  StartSchema,
} from "@shikanime-studio/sorties-sdk/files";
import { NoRoom, StudioFull } from "@shikanime-studio/transfert-sdk/sending";
import { Schema } from "effect";
import { Rpc, RpcGroup } from "effect/rpc";

/** Where Fade's server answers its own pages about sorties. */
export const sortiesPath = "/rpc/sorties";

/** Sorties, or Transfert behind it, gave no answer. Why is in the logs. */
export class SortiesAway extends Schema.TaggedError<SortiesAway>()(
  "SortiesAway",
  {},
) {}

/** The sortie was removed, or who asks left it. */
export class SortieGone extends Schema.TaggedError<SortieGone>()(
  "SortieGone",
  {},
) {}

const Unanswered = [NotAllowed, AccountsAway, SortiesAway] as const;

/**
 * Sending photos to everyone on a sortie. The browser puts them in Transfert
 * itself, and asks the rest of Fade's server, which keeps the permission.
 */
export class SortieRpcs extends RpcGroup.make(
  /** The nearest to today first. */
  Rpc.make("list", {
    success: Schema.Array(SortieChoiceSchema),
    error: Schema.Union(Unanswered),
  }),
  Rpc.make("start", {
    payload: StartSchema,
    success: StartedSchema,
    error: Schema.Union([
      ...Unanswered,
      SortieGone,
      NotConnected,
      NoRoom,
      StudioFull,
    ]),
  }),
  /** Shows the photos to everyone on the sortie, and tells them once. */
  Rpc.make("finish", {
    payload: { delivery: Schema.String },
    error: Schema.Union([...Unanswered, SortieGone]),
  }),
).middleware(SignedIn) {}
