import type {
  NoArtist,
  NoItem,
  NoPicture,
  NoRoom,
  NotAnAdmin,
  RoleUnknown,
  TooManyItems,
} from "@shikanime-studio/reiya-sdk/own-merch";
import type { NotAPicture } from "../lib/own-merch/small-picture";
import { Match } from "effect";
import { useWords } from "../i18n/messages";

type Refusal =
  | NoArtist
  | NoItem
  | NoPicture
  | NoRoom
  | NotAnAdmin
  | NotAPicture
  | RoleUnknown
  | TooManyItems;

/** The words for why something can't be done with merch. */
export function useMerchRefusal() {
  const t = useWords();
  return Match.typeTags<Refusal, string>()({
    NoArtist: () => t("refused.noArtist"),
    NoItem: () => t("refused.noItem"),
    NoPicture: () => t("refused.noPicture"),
    NoRoom: () => t("refused.noRoom"),
    NotAnAdmin: () => t("refused.notAnAdmin"),
    NotAPicture: () => t("refused.notAPicture"),
    RoleUnknown: () => t("refused.roleUnknown"),
    TooManyItems: ({ most }) => t("refused.tooManyItems", { most }),
  });
}
