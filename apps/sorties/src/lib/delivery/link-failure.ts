import type {
  LinkLocked,
  LinkPrivate,
} from "@shikanime-studio/transfert-sdk/links";
import type { LinkGone } from "@shikanime-studio/transfert-sdk/sending";
import type { MessageKey } from "../../i18n/messages";
import { Match } from "effect";

/** Why Transfert does not say what is behind a link. */
export type LinkFailure = LinkGone | LinkLocked | LinkPrivate;

export const linkFailureOf = Match.typeTags<LinkFailure, MessageKey>()({
  LinkGone: () => "files.gone",
  LinkLocked: () => "files.locked",
  LinkPrivate: () => "files.private",
});
