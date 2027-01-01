import {
  AccountsAway,
  NotAllowed,
} from "@shikanime-studio/foundation/access/contract";
import { PageFull } from "@shikanime-studio/links-sdk/contract";
import { SignedIn } from "@shikanime-studio/sdk/session";
import { SortieToken } from "@shikanime-studio/sorties-sdk/invitation";
import { Schema } from "effect";
import { Rpc, RpcGroup } from "effect/rpc";

/** What the pages of Sorties ask their server about the apps around it. */

export const studioPath = "/rpc/studio";

/** What someone can let Sorties do in the other apps. */
export const SortiesAccess = Schema.Literals([
  "transfert",
  "people",
  "links-sorties",
]);
// eslint-disable-next-line ts/no-redeclare
export type SortiesAccess = typeof SortiesAccess.Type;

/** Links gave no answer. Why is in the logs. */
export class LinksSilent extends Schema.TaggedError<LinksSilent>()(
  "LinksSilent",
  {},
) {}

const payload = { token: SortieToken };

export class StudioRpcs extends RpcGroup.make(
  /** Passes once they allowed it. */
  Rpc.make("check", {
    payload: { access: SortiesAccess },
    error: Schema.Union([NotAllowed, AccountsAway]),
  }),
  /** Whether their page of links shows this sortie. */
  Rpc.make("isOnLinks", {
    payload,
    success: Schema.Boolean,
    error: Schema.Union([NotAllowed, AccountsAway, LinksSilent]),
  }),
  Rpc.make("showOnLinks", {
    payload,
    error: Schema.Union([NotAllowed, AccountsAway, LinksSilent, PageFull]),
  }),
).middleware(SignedIn) {}
