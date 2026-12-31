import type { PointerEvent } from "react";
import { StudioPictureLoading } from "@shikanime-studio/design";
import { useId, useRef } from "react";
import { useWords } from "../../i18n/messages";
import { PhotoCanvas } from "../photos/PhotoCanvas";

interface PluginPictureProps {
  /** The photo without the plugin and with it, once they are drawn. */
  before: ImageBitmap | null;
  after: ImageBitmap | null;
  /** Whether they are being drawn, for the ring in their place. */
  isWaiting: boolean;
  name: string;
  /** How much of the photo is without it, from the left, from 0 to 1. */
  split: number;
  /** Lets the line between the two be moved. */
  onSplit?: (split: number) => void;
  /** What a press does that doesn't move the line. Without it, that moves it. */
  onPress?: () => void;
}

/** How far a finger moves, in pixels, before it is no longer a press. */
const Still = 4;

/** A photo without a plugin on the left, and with it on the right. */
export function PluginPicture({
  before,
  after,
  isWaiting,
  name,
  split,
  onSplit,
  onPress,
}: PluginPictureProps) {
  const t = useWords();
  const id = useId();
  const pressRef = useRef<{ x: number; isMoved: boolean } | null>(null);
  const isPress = () => !!onPress && pressRef.current?.isMoved === false;
  const follow = ({ clientX }: PointerEvent) => {
    const press = pressRef.current;
    if (press && Math.abs(clientX - press.x) > Still) press.isMoved = true;
  };
  const place = `${split * 100}%`;
  if (!before || !after) return isWaiting ? <StudioPictureLoading /> : null;
  return (
    <>
      <PhotoCanvas
        bitmap={after}
        label={t("plugins.picture", { name })}
        className="h-full w-full object-cover"
      />
      <PhotoCanvas
        bitmap={before}
        className="absolute inset-0 h-full w-full object-cover"
        style={{ clipPath: `inset(0 calc(100% - ${place}) 0 0)` }}
      />
      <span
        aria-hidden
        className="absolute inset-y-0 w-0.5 -translate-x-1/2 bg-white shadow"
        style={{ left: place }}
      />
      {onSplit && (
        <input
          aria-label={t("plugins.compare")}
          className="absolute inset-0 z-[1] m-0 h-full w-full cursor-ew-resize touch-pan-y opacity-0"
          id={id}
          max={1}
          min={0}
          onChange={({ target }) => {
            if (!isPress()) onSplit(target.valueAsNumber);
          }}
          onPointerCancel={() => (pressRef.current = null)}
          onPointerDown={({ clientX }) =>
            (pressRef.current = { x: clientX, isMoved: false })
          }
          onPointerMoveCapture={follow}
          // A finger on a slider makes no click.
          onPointerUp={() => {
            const wasPress = isPress();
            pressRef.current = null;
            if (wasPress) onPress?.();
          }}
          step={0.01}
          type="range"
          value={split}
        />
      )}
    </>
  );
}
