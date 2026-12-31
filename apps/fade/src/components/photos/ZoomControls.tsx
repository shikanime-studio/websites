import { Button } from "@astryxdesign/core/Button";
import { useAtomValue } from "@effect/atom-react";
import { StudioIconButton } from "@shikanime-studio/design";
import { Minus, Plus } from "lucide-react";
import { useZoomSteps } from "../../hooks/photos/useZoomSteps";
import { useKeyTip } from "../../hooks/shortcuts/useKeyTip";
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
import { PhotoTools } from "./PhotoTools";

const percentOf = (scale: number | null) =>
  scale === null ? "–" : `${Math.round(scale * 100)}%`;

/** Between what works on the photo, what zooms it, and what does so at once. */
const Line = () => (
  <span aria-hidden className="border-border -my-1 self-stretch border-l" />
);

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

function ZoomButtons({
  isOff,
  steps,
}: {
  isOff: boolean;
  steps: ReturnType<typeof useZoomSteps>;
}) {
  const t = useWords();
  const tip = useKeyTip();
  const scale = useAtomValue(shownScaleAtom);
  const isClose = useAtomValue(closeUpAtom) !== null;
  // There, two fingers do what these buttons do.
  const isPhone = useIsPhone();
  return (
    <>
      {!isPhone && (
        <StudioIconButton
          icon={<Minus className="h-4 w-4" />}
          label={t("zoom.out")}
          tooltip={tip("zoomOut", t("zoom.out"))}
          size="sm"
          variant="ghost"
          isDisabled={isOff || !isClose}
          onClick={steps.further}
        />
      )}
      <span
        className="w-12 text-center font-mono text-xs tabular-nums"
        role="status"
        aria-label={t("zoom.level")}
      >
        {percentOf(scale)}
      </span>
      {!isPhone && (
        <StudioIconButton
          icon={<Plus className="h-4 w-4" />}
          label={t("zoom.in")}
          tooltip={tip("zoomIn", t("zoom.in"))}
          size="sm"
          variant="ghost"
          isDisabled={isOff}
          onClick={steps.closer}
        />
      )}
      <Line />
      <Button
        label={t(isClose ? "zoom.fit" : "zoom.full")}
        tooltip={tip("toggleZoom", t("shortcut.toggleZoom"))}
        size="sm"
        variant="ghost"
        isDisabled={isOff}
        onClick={steps.toggle}
      />
    </>
  );
}

/**
 * Alone, what keeps the mask in sight is in a corner: a shape has handles. A
 * watermark along the bottom is looked at and dragged, so all make room for it.
 */
const placeClass = (hasZoom: boolean, isWatermarkBelow: boolean) => {
  if (isWatermarkBelow) return "absolute top-2 right-2";
  return `absolute bottom-2 ${hasZoom ? "left-1/2 -translate-x-1/2" : "right-2"}`;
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
          <Line />
        </>
      )}
      {hasZoom && <ZoomButtons isOff={isOff} steps={steps} />}
      {hasZoom && hasMaskToggle && <Line />}
      {hasMaskToggle && <MaskToggle isDisabled={isOff} />}
    </div>
  );
}
