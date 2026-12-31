import type {
  AccountsAway,
  NotAllowed,
} from "@shikanime-studio/foundation/access/contract";
import type { SendFailure } from "@shikanime-studio/foundation/sending/failures";
import type { AppAway } from "@shikanime-studio/sdk/ask";
import type { NotConnected } from "@shikanime-studio/sorties-sdk/contract";
import type { MessageKey } from "../../i18n/messages";
import type { SortieGone, SortiesAway } from "./contract";

/** What can go wrong with a sortie, besides sending files with any link. */
type OwnFailure =
  | AccountsAway
  | AppAway
  | NotAllowed
  | NotConnected
  | SortieGone
  | SortiesAway;

export type SortieFailure = OwnFailure | SendFailure;

/** One without words does not compile. */
const words = {
  AccountsAway: "sortie.away",
  AppAway: "sortie.away",
  NotAllowed: "sortie.notAllowed",
  NotConnected: "sortie.notConnected",
  SortieGone: "sortie.gone",
  SortiesAway: "sortie.away",
} as const satisfies Record<OwnFailure["_tag"], MessageKey>;

const isOwn = (failure: SortieFailure): failure is OwnFailure =>
  Object.hasOwn(words, failure._tag);

/** `others` has the words of sending files with a link. */
export const sortieFailureWords =
  (
    say: (key: (typeof words)[keyof typeof words]) => string,
    others: (failure: SendFailure) => string,
  ) =>
  (failure: SortieFailure): string =>
    isOwn(failure) ? say(words[failure._tag]) : others(failure);
