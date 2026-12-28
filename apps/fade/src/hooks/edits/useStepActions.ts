import type { LucideIcon } from "lucide-react";
import type { NewLayerKind } from "../../lib/edits/edits";
import { useAtom, useAtomSet, useAtomValue } from "@effect/atom-react";
import {
  ArrowLeft,
  ArrowRight,
  Split as SplitIcon,
  Trash2,
} from "lucide-react";
import { useEditWords } from "../../i18n/edit-words";
import { useWords } from "../../i18n/messages";
import {
  activeEditsAtom,
  editActionAtom,
  pickModeAtom,
  selectedNodeAtom,
} from "../../lib/edits/edits-atoms";
import { stepActionAtom } from "../../lib/edits/step-atoms";
import { LayerIcons } from "../../lib/icons";
import { shownToolAtom } from "../../lib/workspace/workspace-atoms";

interface StepAction {
  readonly label: string;
  readonly icon: LucideIcon;
  readonly isDisabled: boolean;
  readonly run: () => void;
}

const NewLayers: readonly NewLayerKind[] = [
  "linear",
  "radial",
  "brush",
  "people",
  "range",
];

/** What can be done where the graph is chosen. */
export function useStepActions(): readonly StepAction[] {
  const t = useWords();
  const words = useEditWords();
  const isLoading = useAtomValue(activeEditsAtom) === null;
  const node = useAtomValue(selectedNodeAtom);
  const [can, act] = useAtom(stepActionAtom);
  const dispatch = useAtomSet(editActionAtom);
  const pick = useAtomSet(pickModeAtom);
  const showTool = useAtomSet(shownToolAtom);

  return [
    ...NewLayers.map((kind) => ({
      ...{ icon: LayerIcons[kind], isDisabled: isLoading },
      label: t(`graph.${kind}`),
      run: () => {
        dispatch({ _tag: "addLayer", kind, after: node.id });
        if (kind === "range") pick("replace");
        // Where it goes comes before what it does.
        showTool({ workspace: "color", tool: "step" });
        showTool({ workspace: "effects", tool: "step" });
      },
    })),
    {
      ...{ label: t("graph.split"), icon: SplitIcon, isDisabled: !can.split },
      run: () => act({ _tag: "split" }),
    },
    {
      ...{ label: t("graph.earlier"), icon: ArrowLeft, isDisabled: !can.earlier },
      run: () => act({ _tag: "earlier" }),
    },
    {
      ...{ label: t("graph.later"), icon: ArrowRight, isDisabled: !can.later },
      run: () => act({ _tag: "later" }),
    },
    {
      label:
        "steps" in node
          ? t("graph.removeBranch")
          : t("graph.remove", { name: words.step(node.name) }),
      ...{ icon: Trash2, isDisabled: !can.remove },
      run: () => act({ _tag: "remove" }),
    },
  ];
}
