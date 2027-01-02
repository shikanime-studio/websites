import type { RenderPlugin } from "@shikanime-studio/images";
import type { NewLayerKind } from "../../lib/edits/edits";
import type { MenuAction } from "../../lib/menu";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import {
  aiFill,
  backdrop,
  body,
  fabric,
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
  BackdropKinds,
  CosplayKinds,
  MadeKinds,
  MakeupKinds,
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
import { isEditGroup, workspaceOf } from "../../lib/workspace/workspaces";
import { useIsPhone } from "../useIsPhone";
import { useToolGroups } from "../workspace/useToolGroups";
import { useWorkspace } from "../workspace/useWorkspace";
import { useStepChanges } from "./useStepChanges";

/** Where the sliders are of what a new step does, unless it does nothing yet. */
const ToolOf: Partial<Record<NewLayerKind, RenderPlugin>> = {
  ...{ skin, neck: skin, hands: skin, undereyes: skin },
  ...{ eyes: whiten, redeyes: whiten, teeth: whiten, nails: whiten },
  ...{ lips: makeup, blush: makeup, eyeshadow: makeup },
  ...{ brows: makeup, eyeliner: makeup, contour: makeup },
  ...{ haircolor: recolor, clothescolor: recolor, eyecolor: recolor },
  ...{ faceshape: face, bodyshape: body },
  ...{ creases: fabric, backdropcreases: fabric },
  ...{ backdrop, blur: backdrop, relight },
  ...{ wigshine: wig, flyaways: wig, hairline: skin },
  aifill: aiFill,
};

/** What makes a new step after another or the last, with the full name of each. */
function useAdd(after: string | undefined) {
  const t = useWords();
  const isDisabled = useAtomValue(isLoadingEditsAtom);
  const dispatch = useAtomSet(editActionAtom);
  const pick = useAtomSet(pickModeAtom);
  const { showTool, unfold } = useToolGroups();
  const { workspace, open } = useWorkspace();
  const isPhone = useIsPhone();
  return (kind: NewLayerKind): MenuAction => ({
    ...{ icon: LayerIcons[kind], isDisabled, label: t(`graph.${kind}`) },
    run: () => {
      dispatch({ _tag: "addLayer", kind, ...(after && { after }) });
      // For the whole photo there is no place to choose: the tool in hand stays.
      if (kind === "whole") return;
      if (kind === "range") pick("replace");
      const tool = ToolOf[kind];
      if (tool === undefined) return;
      if (!isPhone) return showTool(tool.id);
      // A phone that shows only the photo stays with the step.
      unfold(tool.id);
      if (isEditGroup(workspace)) open(workspaceOf(tool));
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
    makeup: MakeupKinds.map(add),
    backdrops: BackdropKinds.map(add),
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
