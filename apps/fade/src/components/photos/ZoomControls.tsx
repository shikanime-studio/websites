import { useAtomValue } from "@effect/atom-react";
import { useZoomSteps } from "../../hooks/photos/useZoomSteps";
import { useIsPhone } from "../../hooks/useIsPhone";
import { useWords } from "../../i18n/messages";
import { areMarksShownAtom, hasMaskAtom } from "../../lib/edits/edits-atoms";
import { hasMarksAtom } from "../../lib/masks/shape-atoms";
import { photoToolAtom } from "../../lib/photos/tool-atom";
import { closeUpAtom, shownScaleAtom } from "../../lib/photos/zoom-atoms";
import { isWatermarkBelowAtom } from "../../lib/watermark/watermark-atoms";
import {
  isEditingAtom,
  workspaceAtom,
} from "../../lib/workspace/workspace-atoms";
import { MarksToggle } from "../masks/MarksToggle";
import { MaskToggle } from "../masks/MaskToggle";
import { BarLine } from "./BarLine";
import { PhotoTools, PullToggle } from "./PhotoTools";
import { ZoomButtons } from "./ZoomButtons";

/**
 * Whether there is something to put away. Shapes lie over a phone's photo beside
 * a tool only. Once they are put away, there has to be a way back.
 */
function useHasMarksToggle(isPhone: boolean) {
  const isBesideTool = useAtomValue(workspaceAtom) !== undefined;
  const hasMarks = useAtomValue(hasMarksAtom);
  const areShown = useAtomValue(areMarksShownAtom);
  const isEditing = useAtomValue(isEditingAtom);
  if (!isEditing) return false;
  return !isPhone || (isBesideTool && (hasMarks || !areShown));
}

/** Which parts of the bar have room, and something to do. */
function useParts() {
  const isPhone = useIsPhone();
  const workspace = useAtomValue(workspaceAtom);
  const isClose = useAtomValue(closeUpAtom) !== null;
  const hasMask = useAtomValue(hasMaskAtom);
  const isEditing = useAtomValue(isEditingAtom);
  const tool = useAtomValue(photoToolAtom);
  const hasMarksToggle = useHasMarksToggle(isPhone);
  // Beside a tool, a phone has room for little, but the hand can be put away.
  const hasZoom =
    !isPhone || workspace === undefined || isClose || tool === "hand";
  // Beside the color tools, a drag on the photo does the same as they do.
  const hasPull = !hasZoom && (workspace === "color" || tool === "pull");
  // Nor has it any for what can't be done now.
  const hasMaskToggle = isEditing && (hasMask || !isPhone);
  return {
    hasZoom,
    hasTools: hasZoom && isEditing,
    hasPull,
    hasMaskToggle,
    hasMarksToggle,
    hasToggles: hasPull || hasMaskToggle || hasMarksToggle,
    isNarrow: isPhone && hasMarksToggle,
  };
}

/**
 * Alone, what keeps the mask in sight is in a corner: a shape has handles. A
 * watermark along the bottom is looked at and dragged, so all make room for it.
 * Margins center it: some browsers put bubbles where a transform took it from.
 */
const placeClass = (hasZoom: boolean, isWatermarkBelow: boolean) => {
  if (isWatermarkBelow) return "absolute top-2 right-2";
  return `absolute bottom-2 ${hasZoom ? "inset-x-0 mx-auto w-fit" : "right-2"}`;
};

interface TogglesProps {
  hasPull: boolean;
  hasMaskToggle: boolean;
  hasMarksToggle: boolean;
  isOff: boolean;
}

/** The drag that grades, what is drawn over the photo, and what a step covers. */
function Toggles({
  hasPull,
  hasMaskToggle,
  hasMarksToggle,
  isOff,
}: TogglesProps) {
  return (
    <>
      {hasPull && <PullToggle isDisabled={isOff} />}
      {hasMarksToggle && <MarksToggle isDisabled={isOff} />}
      {hasMaskToggle && <MaskToggle isDisabled={isOff} />}
    </>
  );
}

interface ZoomControlsProps {
  /** The id of the words that say why it can't zoom, where it can't. */
  offBecause?: string | undefined;
}

/**
 * How large the photo is shown, and buttons to change that. While a photo is
 * edited, the hand is there too, what is drawn over the photo can be put away,
 * and what the chosen step covers can be kept in sight.
 */
export function ZoomControls({ offBecause }: ZoomControlsProps) {
  const t = useWords();
  const steps = useZoomSteps();
  const hasScale = useAtomValue(shownScaleAtom) !== null;
  const { hasZoom, hasTools, hasToggles, isNarrow, ...toggles } = useParts();
  const isWatermarkBelow = useAtomValue(isWatermarkBelowAtom);
  const isOff = offBecause !== undefined;
  if (!hasScale && !isOff) return null;
  if (!hasZoom && !hasToggles) return null;

  return (
    <div
      role="group"
      aria-label={t("zoom")}
      aria-describedby={offBecause}
      className={`bg-surface border-border flex items-center gap-1 border ${hasZoom ? "p-1" : ""} ${isOff ? "" : placeClass(hasZoom, isWatermarkBelow)}`}
    >
      {hasTools && (
        <>
          <PhotoTools isDisabled={isOff} />
          <BarLine />
        </>
      )}
      {hasZoom && (
        <ZoomButtons isOff={isOff} isNarrow={isNarrow} steps={steps} />
      )}
      {hasZoom && hasToggles && <BarLine />}
      <Toggles {...toggles} isOff={isOff} />
    </div>
  );
}
