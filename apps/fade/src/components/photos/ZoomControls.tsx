import { Button } from "@astryxdesign/core/Button";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { StudioIconButton } from "@shikanime-studio/design";
import { useHotkey } from "@tanstack/react-hotkeys";
import { Minus, Plus } from "lucide-react";
import { useIsPhone } from "../../hooks/useIsPhone";
import { useWords } from "../../i18n/messages";
import { hasMaskAtom } from "../../lib/edits/edits-atoms";
import {
  closeUpAtom,
  shownScaleAtom,
  zoomActionAtom,
} from "../../lib/photos/zoom-atoms";
import { shortcuts } from "../../lib/shortcuts/shortcuts";
import { isWatermarkBelowAtom } from "../../lib/watermark/watermark-atoms";
import { workspaceAtom } from "../../lib/workspace/workspace-atoms";
import { MaskToggle } from "../masks/MaskToggle";

const percentOf = (scale: number | null) =>
  scale === null ? "–" : `${Math.round(scale * 100)}%`;

/** Between what zooms the photo in steps, and what does so at once. */
const Line = () => (
  <span aria-hidden className="border-border -my-1 self-stretch border-l" />
);

/** What changes how large the photo is shown, with the keys for it. */
function useZoomSteps() {
  const zoom = useAtomSet(zoomActionAtom);
  const closer = () => zoom({ _tag: "in" });
  const further = () => zoom({ _tag: "out" });
  const toggle = () => zoom({ _tag: "toggle" });
  useHotkey(shortcuts.zoomIn, closer);
  useHotkey(shortcuts.zoomOut, further);
  useHotkey(shortcuts.toggleZoom, toggle);
  return { closer, further, toggle };
}

/** Which parts of the bar have room, and something to do. */
function useParts() {
  const isPhone = useIsPhone();
  const workspace = useAtomValue(workspaceAtom);
  const isClose = useAtomValue(closeUpAtom) !== null;
  const hasMask = useAtomValue(hasMaskAtom);
  const isEditing = workspace !== "library" && workspace !== "export";
  return {
    // Beside a tool, a phone has room for little.
    hasZoom: !isPhone || workspace === undefined || isClose,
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
          size="sm"
          variant="ghost"
          isDisabled={isOff}
          onClick={steps.closer}
        />
      )}
      <Line />
      <Button
        label={t(isClose ? "zoom.fit" : "zoom.full")}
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
 * edited, what the chosen step covers can be kept in sight as well.
 */
export function ZoomControls({ offBecause }: ZoomControlsProps) {
  const t = useWords();
  const steps = useZoomSteps();
  const hasScale = useAtomValue(shownScaleAtom) !== null;
  const { hasZoom, hasMaskToggle } = useParts();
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
      {hasZoom && <ZoomButtons isOff={isOff} steps={steps} />}
      {hasZoom && hasMaskToggle && <Line />}
      {hasMaskToggle && <MaskToggle isDisabled={isOff} />}
    </div>
  );
}
