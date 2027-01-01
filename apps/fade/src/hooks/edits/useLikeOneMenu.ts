import type { MenuAction } from "../../lib/menu";
import { useAtom, useAtomSet, useAtomValue } from "@effect/atom-react";
import { Interrupt } from "effect/reactivity/Atom";
import {
  ClipboardPaste,
  Contrast,
  Copy,
  Layers,
  Square,
  Undo2,
  Wallpaper,
} from "lucide-react";
import { useWords } from "../../i18n/messages";
import { allPasteOptions } from "../../lib/edits/copied";
import {
  canPasteAtom,
  copiedEditsAtom,
  pasteAtom,
} from "../../lib/edits/copied-atoms";
import { isLoadingEditsAtom } from "../../lib/edits/edits-atoms";
import {
  isChangingAllAtom,
  lastSharedChangeAtom,
  undoAllAtom,
} from "../../lib/edits/together-atoms";
import { hasNoGpuAtom } from "../../lib/photos/gallery-atoms";
import { peopleFinderAtom } from "../../lib/plugins/plugin-atoms";
import { matchAtom, matchTargetsAtom } from "../../lib/shoot/match-atoms";

/** Taking the edits of the photo on screen along, and putting them on. */
function useCopying(): readonly MenuAction[] {
  const t = useWords();
  const isLoading = useAtomValue(isLoadingEditsAtom);
  const copy = useAtomSet(copiedEditsAtom);
  const paste = useAtomSet(pasteAtom);
  const isDisabled = !useAtomValue(canPasteAtom);
  return [
    { label: t("copy"), icon: Copy, isDisabled: isLoading, run: () => copy() },
    {
      ...{ label: t("copy.pasteEdits"), icon: ClipboardPaste, isDisabled },
      run: () => paste(),
    },
    {
      ...{ label: t("copy.pasteAll"), icon: Layers, isDisabled },
      run: () => paste(allPasteOptions),
    },
  ];
}

/** The others get the colors of the photo on screen. It can be stopped. */
function useMatching(): readonly MenuAction[] {
  const t = useWords();
  const [{ waiting }, match] = useAtom(matchAtom);
  const hasOthers = useAtomValue(matchTargetsAtom).length > 0;
  const isDisabled = useAtomValue(hasNoGpuAtom) || !hasOthers;
  const hasNoFinder = useAtomValue(peopleFinderAtom) === null;
  if (waiting) {
    return [
      { label: t("match.stop"), icon: Square, run: () => match(Interrupt) },
    ];
  }
  return [
    {
      ...{ label: t("match"), icon: Contrast, isDisabled },
      run: () => match("whole"),
    },
    {
      ...{ label: t("match.backdrops"), icon: Wallpaper },
      isDisabled: isDisabled || hasNoFinder,
      run: () => match("backdrop"),
    },
  ];
}

/** What makes the chosen photos look like one of them, and takes it back. */
export function useLikeOneMenu(): readonly MenuAction[] {
  const t = useWords();
  const copying = useCopying();
  const matching = useMatching();
  const undo = useAtomSet(undoAllAtom);
  const canUndo = useAtomValue(lastSharedChangeAtom) !== null;
  const isChanging = useAtomValue(isChangingAllAtom);
  return [
    ...copying,
    ...matching,
    {
      ...{ label: t("chosen.undoAll"), icon: Undo2 },
      isDisabled: !canUndo || isChanging,
      run: () => undo(),
    },
  ];
}
