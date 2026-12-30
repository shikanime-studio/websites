import type { NewLayerKind } from "../../lib/edits/edits";
import type { MenuAction } from "../../lib/menu";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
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
import { useWords } from "../../i18n/messages";
import { NewLayerKinds, RetouchKinds } from "../../lib/edits/edits";
import {
  editActionAtom,
  isLoadingEditsAtom,
  pickModeAtom,
} from "../../lib/edits/edits-atoms";
import { chosenStepAtom } from "../../lib/edits/step-atoms";
import { LayerIcons } from "../../lib/icons";
import { shownToolAtom } from "../../lib/workspace/workspace-atoms";
import { useStepChanges } from "./useStepChanges";

export interface StepAction extends MenuAction {
  /** Whether it is one of the retouches, of which there are many. */
  readonly isRetouch?: boolean;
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

/** What can be done where the graph is chosen: what to add, and the changes. */
export function useStepActions(): readonly StepAction[] {
  const t = useWords();
  const isLoading = useAtomValue(isLoadingEditsAtom);
  const { id: chosen } = useAtomValue(chosenStepAtom);
  const dispatch = useAtomSet(editActionAtom);
  const pick = useAtomSet(pickModeAtom);
  const showTool = useAtomSet(shownToolAtom);
  const changes = useStepChanges();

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
    ...changes,
  ];
}
