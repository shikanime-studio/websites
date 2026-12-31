import type {
  NoAccount,
  NoTicket,
  RolesUnknown,
} from "@shikanime-studio/support-sdk/contract";
import { Match } from "effect";
import { useWords } from "../i18n/messages";

/** The words for why someone can't read or change a ticket. */
export function useRefusal() {
  const t = useWords();
  return Match.typeTags<NoAccount | NoTicket | RolesUnknown, string>()({
    NoAccount: () => t("ticket.noAccount"),
    NoTicket: () => t("ticket.none"),
    RolesUnknown: () => t("inbox.rolesUnknown"),
  });
}
