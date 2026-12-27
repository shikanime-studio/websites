import type { LucideIcon } from "lucide-react";
import type { NewLayerKind } from "../lib/edits";
import { useAtom, useAtomSet, useAtomValue } from "@effect/atom-react";
import {
  ArrowLeft,
  ArrowRight,
  Split as SplitIcon,
  Trash2,
} from "lucide-react";
import { LayerIcons } from "../components/icons";
import {
  activeEditsAtom,
  editActionAtom,
  pickModeAtom,
  selectedNodeAtom,
} from "../lib/edits-atoms";
import { stepActionAtom } from "../lib/step-atoms";
import { shownToolAtom } from "../lib/workspace-atoms";

interface StepAction {
  readonly label: string;
  readonly icon: LucideIcon;
  readonly isDisabled: boolean;
  readonly run: () => void;
}

const NewLayers: ReadonlyArray<readonly [NewLayerKind, string]> = [
  ["linear", "Add linear"],
  ["radial", "Add radial"],
  ["brush", "Add brush"],
  ["range", "Add color range"],
];

/** What can be done where the graph is chosen. */
export function useStepActions(): readonly StepAction[] {
  const isLoading = useAtomValue(activeEditsAtom) === null;
  const node = useAtomValue(selectedNodeAtom);
  const [can, act] = useAtom(stepActionAtom);
  const dispatch = useAtomSet(editActionAtom);
  const pick = useAtomSet(pickModeAtom);
  const showTool = useAtomSet(shownToolAtom);

  return [
    ...NewLayers.map(([kind, label]) => ({
      ...{ label, icon: LayerIcons[kind], isDisabled: isLoading },
      run: () => {
        dispatch({ _tag: "addLayer", kind, after: node.id });
        if (kind === "range") pick("replace");
        // Where it goes comes before what it does.
        showTool({ workspace: "color", tool: "step" });
        showTool({ workspace: "effects", tool: "step" });
      },
    })),
    {
      ...{ label: "Split", icon: SplitIcon, isDisabled: !can.split },
      run: () => act({ _tag: "split" }),
    },
    {
      ...{ label: "Move earlier", icon: ArrowLeft, isDisabled: !can.earlier },
      run: () => act({ _tag: "earlier" }),
    },
    {
      ...{ label: "Move later", icon: ArrowRight, isDisabled: !can.later },
      run: () => act({ _tag: "later" }),
    },
    {
      label: `Remove ${"steps" in node ? "branch" : node.name}`,
      ...{ icon: Trash2, isDisabled: !can.remove },
      run: () => act({ _tag: "remove" }),
    },
  ];
}
