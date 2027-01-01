import type { ContextMenuOption } from "@astryxdesign/core/ContextMenu";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import {
  Ban,
  CheckCheck,
  ClipboardPaste,
  Copy,
  Flag as FlagIcon,
  SlidersHorizontal,
  Star,
} from "lucide-react";
import { useWords } from "../../i18n/messages";
import {
  canPasteAtom,
  copiedEditsAtom,
  pasteAtom,
} from "../../lib/edits/copied-atoms";
import { isLoadingEditsAtom } from "../../lib/edits/edits-atoms";
import { menuOf } from "../../lib/menu";
import { chooseAtom } from "../../lib/photos/chosen-atoms";
import { rateAtom, shownRatingAtom } from "../../lib/ratings/rate-atoms";
import { flagAfterPress, StarCounts } from "../../lib/ratings/ratings";
import { useStartScene } from "../scenes/useStartScene";

/** Marks a photo of a list with its name. */
export const PhotoAttribute = "data-photo";

function useRatingItems(): readonly ContextMenuOption[] {
  const t = useWords();
  const { flag } = useAtomValue(shownRatingAtom);
  const rate = useAtomSet(rateAtom);
  return [
    ...menuOf([
      {
        label: t(flag === "picked" ? "rating.unpick" : "rating.pick"),
        icon: FlagIcon,
        run: () => rate({ flag: flagAfterPress(flag, "picked") }),
      },
      {
        label: t(flag === "rejected" ? "rating.unreject" : "rating.reject"),
        icon: Ban,
        run: () => rate({ flag: flagAfterPress(flag, "rejected") }),
      },
    ]),
    {
      id: "stars",
      label: t("rating.stars.give"),
      icon: <Star className="h-4 w-4" />,
      items: StarCounts.map((stars) => ({
        id: String(stars),
        label: t(stars === 0 ? "rating.stars.none" : "rating.stars", {
          count: stars,
        }),
        onClick: () => rate({ stars }),
      })),
    },
  ];
}

function useCopyItems(): readonly ContextMenuOption[] {
  const t = useWords();
  const isLoading = useAtomValue(isLoadingEditsAtom);
  const copy = useAtomSet(copiedEditsAtom);
  const canPaste = useAtomValue(canPasteAtom);
  const paste = useAtomSet(pasteAtom);
  return menuOf([
    {
      ...{ label: t("copy"), icon: Copy, isDisabled: isLoading },
      run: () => copy(),
    },
    {
      ...{ label: t("copy.pasteEdits"), icon: ClipboardPaste },
      isDisabled: !canPaste,
      run: () => paste(),
    },
  ]);
}

/** What a menu offers for the photo on screen, or for all that are chosen. */
export function usePhotoItems(
  onOpen: (() => void) | undefined,
): readonly ContextMenuOption[] {
  const t = useWords();
  const choose = useAtomSet(chooseAtom);
  const ratingItems = useRatingItems();
  const copyItems = useCopyItems();
  const startScene = useStartScene();
  const open = { label: t("photos.edit"), icon: SlidersHorizontal };
  return [
    ...menuOf(onOpen ? [{ ...open, run: onOpen }] : []),
    ...ratingItems,
    { type: "divider" },
    ...copyItems,
    ...menuOf([
      { label: t("chosen.all"), icon: CheckCheck, run: () => choose("all") },
      startScene,
    ]),
  ];
}
