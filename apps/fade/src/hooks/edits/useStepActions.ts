import type { LucideIcon } from "lucide-react";
import type { NewLayerKind } from "../../lib/edits/edits";
import { useAtom, useAtomSet, useAtomValue } from "@effect/atom-react";
import {
  backdrop,
  body,
  face,
  makeup,
  recolor,
  skin,
  whiten,
} from "@shikanime-studio/images";
import { Schema } from "effect";
import {
  ArrowLeft,
  ArrowRight,
  PencilLine,
  Split as SplitIcon,
  Trash2,
} from "lucide-react";
import { useEditWords } from "../../i18n/edit-words";
import { useWords } from "../../i18n/messages";
import { NewLayerKinds, RetouchKinds } from "../../lib/edits/edits";
import {
  editActionAtom,
  isLoadingEditsAtom,
  pickModeAtom,
} from "../../lib/edits/edits-atoms";
import {
  chosenStepAtom,
  renamedStepAtom,
  stepActionAtom,
} from "../../lib/edits/step-atoms";
import { LayerIcons } from "../../lib/icons";
import { shownToolAtom } from "../../lib/workspace/workspace-atoms";

export interface StepAction {
  readonly label: string;
  readonly icon: LucideIcon;
  readonly isDisabled: boolean;
  /** Whether it is one of the retouches, of which there are many. */
  readonly isRetouch?: boolean;
  readonly run: () => void;
}

/** Where the sliders are of what a new step does, unless it does nothing yet. */
const ToolOf: Partial<Record<NewLayerKind, string>> = {
  ...{ skin: skin.id, undereyes: skin.id },
  ...{ eyes: whiten.id, teeth: whiten.id },
  ...{ lips: makeup.id, blush: makeup.id, eyeshadow: makeup.id },
  ...{ brows: makeup.id, haircolor: recolor.id, clothescolor: recolor.id },
  ...{ faceshape: face.id, bodyshape: body.id },
  ...{ backdrop: backdrop.id, blur: backdrop.id },
};

const isRetouch = Schema.is(Schema.Literals(RetouchKinds));

/** What can be done where the graph is chosen. */
export function useStepActions(): readonly StepAction[] {
  const t = useWords();
  const words = useEditWords();
  const isLoading = useAtomValue(isLoadingEditsAtom);
  const { id: chosen, name } = useAtomValue(chosenStepAtom);
  const [can, act] = useAtom(stepActionAtom);
  const dispatch = useAtomSet(editActionAtom);
  const pick = useAtomSet(pickModeAtom);
  const rename = useAtomSet(renamedStepAtom);
  const showTool = useAtomSet(shownToolAtom);

  return [
    ...NewLayerKinds.map((kind) => ({
      ...{ icon: LayerIcons[kind], isDisabled: isLoading },
      ...{ label: t(`graph.${kind}`), isRetouch: isRetouch(kind) },
      run: () => {
        dispatch({ _tag: "addLayer", kind, after: chosen });
        if (kind === "range") pick("replace");
        // Where it goes comes before what it does.
        showTool({ workspace: "color", tool: "step" });
        showTool({ workspace: "effects", tool: ToolOf[kind] ?? "step" });
      },
    })),
    {
      ...{ label: t("graph.split"), icon: SplitIcon, isDisabled: !can.split },
      run: () => act({ _tag: "split" }),
    },
    {
      ...{
        label: t("graph.earlier"),
        icon: ArrowLeft,
        isDisabled: !can.earlier,
      },
      run: () => act({ _tag: "earlier" }),
    },
    {
      ...{ label: t("graph.later"), icon: ArrowRight, isDisabled: !can.later },
      run: () => act({ _tag: "later" }),
    },
    {
      ...{ label: t("graph.rename"), icon: PencilLine },
      isDisabled: isLoading || name === null,
      run: () => rename(chosen),
    },
    {
      label:
        name === null
          ? t("graph.removeBranch")
          : t("graph.remove", { name: words.step(name) }),
      ...{ icon: Trash2, isDisabled: !can.remove },
      run: () => act({ _tag: "remove" }),
    },
  ];
}
