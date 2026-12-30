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
import { useWords } from "../../i18n/messages";
import { NewLayerKinds, PartKinds, RetouchKinds } from "../../lib/edits/edits";
import {
  editActionAtom,
  isLoadingEditsAtom,
  pickModeAtom,
} from "../../lib/edits/edits-atoms";
import { chosenStepAtom } from "../../lib/edits/step-atoms";
import { LayerIcons } from "../../lib/icons";
import { shownToolAtom } from "../../lib/workspace/workspace-atoms";
import { useIsPhone } from "../useIsPhone";
import { useToolGroups } from "../workspace/useToolGroups";
import { useStepChanges } from "./useStepChanges";

/** Where the sliders are of what a new step does, unless it does nothing yet. */
const ToolOf: Partial<Record<NewLayerKind, string>> = {
  ...{ skin: skin.id, undereyes: skin.id },
  ...{ eyes: whiten.id, teeth: whiten.id },
  ...{ lips: makeup.id, blush: makeup.id, eyeshadow: makeup.id },
  ...{ brows: makeup.id, eyeliner: makeup.id, contour: makeup.id },
  ...{ haircolor: recolor.id, clothescolor: recolor.id, eyecolor: recolor.id },
  ...{ faceshape: face.id, bodyshape: body.id },
  ...{ backdrop: backdrop.id, blur: backdrop.id },
};

/** What makes a new step after the chosen one, with the full name of each. */
function useAdd() {
  const t = useWords();
  const isDisabled = useAtomValue(isLoadingEditsAtom);
  const { id: chosen } = useAtomValue(chosenStepAtom);
  const dispatch = useAtomSet(editActionAtom);
  const pick = useAtomSet(pickModeAtom);
  const showTool = useAtomSet(shownToolAtom);
  const { showTool: showInGroup } = useToolGroups();
  const isPhone = useIsPhone();
  return (kind: NewLayerKind): MenuAction => ({
    ...{ icon: LayerIcons[kind], isDisabled, label: t(`graph.${kind}`) },
    run: () => {
      dispatch({ _tag: "addLayer", kind, after: chosen });
      if (kind === "range") pick("replace");
      // Where it goes comes before what it does.
      showTool({ workspace: "color", tool: "step" });
      const tool = ToolOf[kind];
      showTool({ workspace: "effects", tool: tool ?? "step" });
      if (tool !== undefined && !isPhone) showInGroup(tool);
    },
  });
}

/** The steps to add, for a menu that says above them what they are. */
export function useAddedSteps() {
  const t = useWords();
  const add = useAdd();
  return {
    parts: PartKinds.map((kind) => ({
      ...add(kind),
      label: t(`graph.part.${kind}`),
    })),
    retouches: RetouchKinds.map(add),
  };
}

/** All that can be done where the graph is chosen, for the search. */
export function useStepActions(): readonly MenuAction[] {
  const add = useAdd();
  const changes = useStepChanges();
  return [...NewLayerKinds.map(add), ...changes];
}
