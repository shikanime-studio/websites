import { Button } from "@astryxdesign/core/Button";
import { ToggleButton } from "@astryxdesign/core/ToggleButton";
import { useAtom, useAtomSet, useAtomValue } from "@effect/atom-react";
import { StudioIconButton } from "@shikanime-studio/design";
import { useHotkey } from "@tanstack/react-hotkeys";
import { Hand, Minus, Plus } from "lucide-react";
import { useIsPhone } from "../../hooks/useIsPhone";
import { useWords } from "../../i18n/messages";
import { isHandTakenAtom } from "../../lib/photos/tool-atom";
import {
  closeUpAtom,
  shownScaleAtom,
  zoomActionAtom,
} from "../../lib/photos/zoom-atoms";
import { shortcuts } from "../../lib/shortcuts/shortcuts";
import { workspaceAtom } from "../../lib/workspace/workspace-atoms";

const percentOf = (scale: number | null) =>
  scale === null ? "–" : `${Math.round(scale * 100)}%`;

/** Between what moves the photo, what zooms it, and what does so at once. */
const Line = () => (
  <span aria-hidden className="border-border -my-1 self-stretch border-l" />
);

interface ZoomControlsProps {
  /** The id of the words that say why it can't zoom, where it can't. */
  offBecause?: string | undefined;
}

/** How large the photo is shown, and buttons to change that. */
export function ZoomControls({ offBecause }: ZoomControlsProps) {
  const t = useWords();
  const zoom = useAtomSet(zoomActionAtom);
  const scale = useAtomValue(shownScaleAtom);
  const isClose = useAtomValue(closeUpAtom) !== null;
  const isHandTaken = useAtomValue(isHandTakenAtom);
  // There, two fingers do what these buttons do.
  const isPhone = useIsPhone();
  const closer = () => zoom({ _tag: "in" });
  const further = () => zoom({ _tag: "out" });
  const toggle = () => zoom({ _tag: "toggle" });
  useHotkey(shortcuts.zoomIn, closer);
  useHotkey(shortcuts.zoomOut, further);
  useHotkey(shortcuts.toggleZoom, toggle);
  const hasTool = useAtomValue(workspaceAtom) !== undefined;
  const isOff = offBecause !== undefined;
  if (scale === null && !isOff) return null;
  if (isPhone && hasTool && !isClose && !isHandTaken) return null;

  return (
    <div
      role="group"
      aria-label={t("zoom")}
      aria-describedby={offBecause}
      className={`bg-surface border-border flex items-center gap-1 border p-1 ${isOff ? "" : "absolute bottom-2 left-1/2 -translate-x-1/2"}`}
    >
      <HandButton isOff={isOff} />
      <Line />
      {!isPhone && (
        <StudioIconButton
          icon={<Minus className="h-4 w-4" />}
          label={t("zoom.out")}
          size="sm"
          variant="ghost"
          isDisabled={isOff || !isClose}
          onClick={further}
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
          onClick={closer}
        />
      )}
      <Line />
      <Button
        label={t(isClose ? "zoom.fit" : "zoom.full")}
        size="sm"
        variant="ghost"
        isDisabled={isOff}
        onClick={toggle}
      />
    </div>
  );
}

/** Takes the hand, to drag the photo with, or puts it away. */
function HandButton({ isOff }: { isOff: boolean }) {
  const t = useWords();
  const [isTaken, take] = useAtom(isHandTakenAtom);
  return (
    <ToggleButton
      icon={<Hand className="h-4 w-4" />}
      isDisabled={isOff}
      isIconOnly
      isPressed={isTaken}
      label={t("zoom.hand")}
      onPressedChange={take}
      size="sm"
      tooltip={t("zoom.handTip")}
    />
  );
}
