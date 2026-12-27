import type { LucideIcon } from "lucide-react";
import type { NewLayerKind } from "../lib/edits";
import { useAtom, useAtomSet, useAtomValue } from "@effect/atom-react";
import {
  ArrowLeft,
  ArrowRight,
  Blend,
  Brush,
  Circle,
  Split as SplitIcon,
  Trash2,
} from "lucide-react";
import {
  activeEditsAtom,
  editActionAtom,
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

const NewLayers: ReadonlyArray<readonly [NewLayerKind, string, LucideIcon]> = [
  ["linear", "Add linear", Blend],
  ["radial", "Add radial", Circle],
  ["brush", "Add brush", Brush],
];

/** What can be done where the graph is chosen. */
export function useStepActions(): readonly StepAction[] {
  const isLoading = useAtomValue(activeEditsAtom) === null;
  const node = useAtomValue(selectedNodeAtom);
  const [can, act] = useAtom(stepActionAtom);
  const dispatch = useAtomSet(editActionAtom);
  const showTool = useAtomSet(shownToolAtom);

  return [
    ...NewLayers.map(([kind, label, icon]) => ({
      ...{ label, icon, isDisabled: isLoading },
      run: () => {
        dispatch({ _tag: "addLayer", kind, after: node.id });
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
