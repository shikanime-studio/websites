import { useAtomValue } from "@effect/atom-react";
import { useZoomSteps } from "../../hooks/photos/useZoomSteps";
import { useIsPhone } from "../../hooks/useIsPhone";
import { useWords } from "../../i18n/messages";
import { hasMaskAtom } from "../../lib/edits/edits-atoms";
import { isHandTakenAtom } from "../../lib/photos/tool-atom";
import { closeUpAtom, shownScaleAtom } from "../../lib/photos/zoom-atoms";
import { isWatermarkBelowAtom } from "../../lib/watermark/watermark-atoms";
import {
  isEditingAtom,
  workspaceAtom,
} from "../../lib/workspace/workspace-atoms";
import { MaskToggle } from "../masks/MaskToggle";
import { BarLine } from "./BarLine";
import { PhotoTools } from "./PhotoTools";
import { ZoomButtons } from "./ZoomButtons";

/** Which parts of the bar have room, and something to do. */
function useParts() {
  const isPhone = useIsPhone();
  const workspace = useAtomValue(workspaceAtom);
  const isClose = useAtomValue(closeUpAtom) !== null;
  const hasMask = useAtomValue(hasMaskAtom);
  const isEditing = useAtomValue(isEditingAtom);
  const isHandTaken = useAtomValue(isHandTakenAtom);
  // Beside a tool, a phone has room for little, but the hand can be put away.
  const hasZoom = !isPhone || workspace === undefined || isClose || isHandTaken;
  return {
    hasZoom,
    hasTools: hasZoom && isEditing,
    // Nor has it any for what can't be done now.
    hasMaskToggle: isEditing && (hasMask || !isPhone),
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

interface ZoomControlsProps {
  /** The id of the words that say why it can't zoom, where it can't. */
  offBecause?: string | undefined;
}

/**
 * How large the photo is shown, and buttons to change that. While a photo is
 * edited, the hand is there too, and what the chosen step covers can be kept in
 * sight.
 */
export function ZoomControls({ offBecause }: ZoomControlsProps) {
  const t = useWords();
  const steps = useZoomSteps();
  const hasScale = useAtomValue(shownScaleAtom) !== null;
  const { hasZoom, hasTools, hasMaskToggle } = useParts();
  const isWatermarkBelow = useAtomValue(isWatermarkBelowAtom);
  const isOff = offBecause !== undefined;
  if (!hasScale && !isOff) return null;
  if (!hasZoom && !hasMaskToggle) return null;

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
      {hasZoom && <ZoomButtons isOff={isOff} steps={steps} />}
      {hasZoom && hasMaskToggle && <BarLine />}
      {hasMaskToggle && <MaskToggle isDisabled={isOff} />}
    </div>
  );
}
