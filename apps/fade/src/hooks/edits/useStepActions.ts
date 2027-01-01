import type { NewLayerKind } from "../../lib/edits/edits";
import type { MenuAction } from "../../lib/menu";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import {
  aiFill,
  backdrop,
  body,
  face,
  makeup,
  recolor,
  relight,
  skin,
  whiten,
  wig,
} from "@shikanime-studio/images";
import { Split } from "lucide-react";
import { useWords } from "../../i18n/messages";
import {
  CosplayKinds,
  MadeKinds,
  NewLayerKinds,
  PlaceKinds,
  RetouchKinds,
} from "../../lib/edits/edits";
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
  ...{ backdrop: backdrop.id, blur: backdrop.id, relight: relight.id },
  ...{ wigshine: wig.id, flyaways: wig.id, hairline: skin.id },
  aifill: aiFill.id,
};

/** What makes a new step after another or the last, with the full name of each. */
function useAdd(after: string | undefined) {
  const t = useWords();
  const isDisabled = useAtomValue(isLoadingEditsAtom);
  const dispatch = useAtomSet(editActionAtom);
  const pick = useAtomSet(pickModeAtom);
  const showTool = useAtomSet(shownToolAtom);
  const { showTool: showInGroup } = useToolGroups();
  const isPhone = useIsPhone();
  return (kind: NewLayerKind): MenuAction => ({
    ...{ icon: LayerIcons[kind], isDisabled, label: t(`graph.${kind}`) },
    run: () => {
      dispatch({ _tag: "addLayer", kind, ...(after && { after }) });
      // For the whole photo there is no place to choose: the tool in hand stays.
      if (kind === "whole") return;
      if (kind === "range") pick("replace");
      // Where it goes comes before what it does.
      showTool({ workspace: "color", tool: "step" });
      const tool = ToolOf[kind];
      showTool({ workspace: "effects", tool: tool ?? "step" });
      if (tool !== undefined && !isPhone) showInGroup(tool);
    },
  });
}

/** Branches side by side, to fill, after a step or the last. */
function useAddSplit(after: string | undefined): MenuAction {
  const t = useWords();
  const isDisabled = useAtomValue(isLoadingEditsAtom);
  const dispatch = useAtomSet(editActionAtom);
  return {
    ...{ icon: Split, isDisabled, label: t("graph.split") },
    run: () => dispatch({ _tag: "addSplit", ...(after && { after }) }),
  };
}

/**
 * What to add after a step, in a branch or after the last one, for a menu that
 * says above it what it is.
 */
export function useAddedSteps(after: string | undefined) {
  const t = useWords();
  const add = useAdd(after);
  const split = useAddSplit(after);
  return {
    split,
    places: PlaceKinds.map((kind) => ({
      ...add(kind),
      label: t(`graph.part.${kind}`),
    })),
    retouches: RetouchKinds.map(add),
    cosplay: CosplayKinds.map(add),
    made: MadeKinds.map(add),
  };
}

/** All that can be done where the graph is chosen, for the search. */
export function useStepActions(): readonly MenuAction[] {
  const add = useAdd(useAtomValue(chosenStepAtom).id);
  const changes = useStepChanges();
  return [...NewLayerKinds.map(add), ...changes];
}
