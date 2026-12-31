import type {
  AlreadyThere,
  NoLink,
  NoSortie,
  PageFull,
  SortiesAway,
} from "@shikanime-studio/links-sdk/contract";
import { Match } from "effect";
import { useWords } from "../i18n/messages";

/** The words for why a link can't be added or changed. */
export function useRefusal() {
  const t = useWords();
  return Match.typeTags<
    AlreadyThere | NoLink | NoSortie | PageFull | SortiesAway,
    string
  >()({
    AlreadyThere: () => t("refused.alreadyThere"),
    NoLink: () => t("refused.noLink"),
    NoSortie: () => t("refused.noSortie"),
    PageFull: ({ most }) => t("refused.pageFull", { most }),
    SortiesAway: () => t("refused.sortiesAway"),
  });
}
