import type { Whereabouts } from "@shikanime-studio/foundation/pointing";
import type { LucideIcon } from "lucide-react";
import type { SearchEntry } from "../../lib/workspace/search-entry";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import {
  CheckCheck,
  ClipboardPaste,
  History,
  Split,
  Undo2,
  WandSparkles,
} from "lucide-react";
import { useEditWords } from "../../i18n/edit-words";
import { useWords } from "../../i18n/messages";
import {
  canPasteAtom,
  copiedEditsAtom,
  pasteAtom,
} from "../../lib/edits/copied-atoms";
import { stepsIn } from "../../lib/edits/edit-graph";
import { history, shownVersion } from "../../lib/edits/edits";
import {
  activeEditsAtom,
  editActionAtom,
  stackAtom,
} from "../../lib/edits/edits-atoms";
import { noteOn, pinnedVersions } from "../../lib/edits/marks";
import {
  lastSharedChangeAtom,
  undoAllAtom,
} from "../../lib/edits/together-atoms";
import { shownVersionsAtom } from "../../lib/edits/versions-atoms";
import { LayerIcons, toolIcon } from "../../lib/icons";
import { chooseAtom } from "../../lib/photos/chosen-atoms";
import { useAskBar } from "../ask/useAskBar";
import { useStepActions } from "../edits/useStepActions";
import { useWhereabouts } from "../pointing/useWhereabouts";
import { useIsPhone } from "../useIsPhone";
import { usePanels } from "../workspace/usePanels";
import { useWorkspace } from "../workspace/useWorkspace";

/** Opens what one asks in: a bar on a phone, and elsewhere a panel. */
function useOpenAsk() {
  const bar = useAskBar();
  const { place, panel, change } = usePanels();
  const { open } = useWorkspace();
  const isPhone = useIsPhone();
  return () => {
    if (isPhone) {
      bar.open();
      return;
    }
    // The Library has no panel to ask in.
    const isHere = panel("ask") !== undefined;
    if (!isHere) open("color");
    change({ _tag: "reveal", place: isHere ? place : "edit", id: "ask" });
  };
}

interface Deed {
  readonly label: string;
  readonly icon: LucideIcon;
  readonly run: () => void;
  readonly isDisabled?: boolean | undefined;
  readonly where?: Whereabouts;
}

/** What can be done to the edit now. */
function useDeeds(): readonly SearchEntry[] {
  const t = useWords();
  const where = useWhereabouts();
  const steps = useStepActions();
  const ask = {
    ...{ label: t("ask"), icon: WandSparkles, run: useOpenAsk() },
    where: where.panel("ask"),
  };
  const copy = useAtomSet(copiedEditsAtom);
  const paste = useAtomSet(pasteAtom);
  const isWithoutCopy = !useAtomValue(canPasteAtom);
  const choose = useAtomSet(chooseAtom);
  const undoAll = useAtomSet(undoAllAtom);
  const hasNoShared = useAtomValue(lastSharedChangeAtom) === null;
  const deeds: readonly Deed[] = [
    ...steps.map(({ label, icon, run, isDisabled }) => ({
      ...{ label, icon, run, isDisabled },
      where: where.panel("steps"),
    })),
    ask,
    { label: t("copy"), icon: toolIcon("copy"), run: copy },
    {
      ...{ label: t("copy.pasteEdits"), icon: ClipboardPaste, run: paste },
      isDisabled: isWithoutCopy,
    },
    { label: t("chosen.all"), icon: CheckCheck, run: () => choose("all") },
    {
      ...{ label: t("chosen.undoAll"), icon: Undo2, run: undoAll },
      isDisabled: hasNoShared,
    },
  ];
  return deeds
    .filter(({ isDisabled }) => !isDisabled)
    .map(({ label, icon, run, where: at = [] }) => ({
      ...{ id: `do:${label}`, group: t("search.edit") },
      ...{ label, icon, where: at, run },
    }));
}

function useStepEntries(): readonly SearchEntry[] {
  const t = useWords();
  const words = useEditWords();
  const graph = useAtomValue(stackAtom);
  const dispatch = useAtomSet(editActionAtom);
  const where = useWhereabouts();
  return stepsIn(graph).map((step) => ({
    ...{ id: `step:${step.id}`, group: t("panel.steps") },
    ...{ label: words.step(step.name), isSearchedOnly: true },
    where: where.step(step.id),
    icon: "branches" in step ? Split : LayerIcons[step.mask.kind],
    run: () => dispatch({ _tag: "select", id: step.id }),
  }));
}

/** The versions of this fork, and what is pinned in the others. */
function useVersionEntries(): readonly SearchEntry[] {
  const t = useWords();
  const words = useEditWords();
  const listed = useAtomValue(shownVersionsAtom);
  const dispatch = useAtomSet(editActionAtom);
  const where = useWhereabouts();
  if (!listed) return [];
  const { edits } = listed;
  const { id: shown } = shownVersion(edits);
  const versions = new Set([...history(edits), ...pinnedVersions(edits)]);
  return Array.from(versions, (version) => ({
    ...{ id: `version:${version.id}`, group: t("panel.versions") },
    ...{ label: words.version(edits, version), isSearchedOnly: true },
    where: where.version(version.id),
    icon: History,
    detail:
      version.id === shown
        ? t("version.shownNow")
        : noteOn(edits, version.id) || version.author?.name,
    run: () => dispatch({ _tag: "showVersion", version: version.id }),
  }));
}

/** What is in the edit: its steps, its versions, and what can be done to it. */
export function useEditEntries(): readonly SearchEntry[] {
  const active = useAtomValue(activeEditsAtom);
  const entries = [...useDeeds(), ...useStepEntries(), ...useVersionEntries()];
  return active ? entries : [];
}
