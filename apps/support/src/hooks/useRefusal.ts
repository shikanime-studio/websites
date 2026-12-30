import type { AdminsUnknown } from "@shikanime-studio/support-sdk/contract";
import { Match } from "effect";
import { useWords } from "../i18n/messages";

/** The words for why someone can't read or mark what people wrote. */
export function useRefusal() {
  const t = useWords();
  return Match.typeTags<AdminsUnknown, string>()({
    AdminsUnknown: () => t("inbox.adminsUnknown"),
  });
}
