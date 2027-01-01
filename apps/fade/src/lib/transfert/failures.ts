import type {
  AccountsAway,
  NotAllowed,
} from "@shikanime-studio/foundation/access/contract";
import type { SendFailure } from "@shikanime-studio/foundation/sending/failures";
import type { AppAway } from "@shikanime-studio/sdk/ask";
import type { MessageKey } from "../../i18n/messages";
import type { TransfertSilent } from "./contract";

/** What can go wrong with a link, besides sending files with any. */
type OwnFailure = AccountsAway | AppAway | NotAllowed | TransfertSilent;

export type LinkFailure = OwnFailure | SendFailure;

/** One without words does not compile. */
const words = {
  AccountsAway: "failure.TransfertAway",
  AppAway: "failure.NoAnswer",
  NotAllowed: "transfert.notAllowed",
  TransfertSilent: "failure.TransfertAway",
} as const satisfies Record<OwnFailure["_tag"], MessageKey>;

const isOwn = (failure: LinkFailure): failure is OwnFailure =>
  Object.hasOwn(words, failure._tag);

/** `others` has the words of sending files with any link. */
export const linkFailureWords =
  (
    say: (key: (typeof words)[keyof typeof words]) => string,
    others: (failure: SendFailure) => string,
  ) =>
  (failure: LinkFailure): string =>
    isOwn(failure) ? say(words[failure._tag]) : others(failure);
