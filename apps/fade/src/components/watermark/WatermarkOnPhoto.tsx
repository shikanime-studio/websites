import type { PointerEvent } from "react";
import { useAtom, useAtomValue } from "@effect/atom-react";
import { anchorAt } from "@shikanime-studio/images";
import { useWords } from "../../i18n/messages";
import { onPage } from "../../lib/photos/zoom";
import {
  laidWatermarkAtom,
  watermarkChoiceAtom,
} from "../../lib/watermark/watermark-atoms";
import { PhotoCanvas } from "../photos/PhotoCanvas";

const percent = (length: number, of: number) => `${(length / of) * 100}%`;

/** The watermark over the photo, as it will be in the file. It can be dragged. */
export function WatermarkOnPhoto() {
  const t = useWords();
  const laid = useAtomValue(laidWatermarkAtom);
  const [{ anchor }, change] = useAtom(watermarkChoiceAtom);
  if (!laid) return null;
  const { place, ratio, whole, area, bitmap } = laid;

  const drag = (event: PointerEvent<HTMLDivElement>) => {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
    const photo = event.currentTarget.parentElement!.getBoundingClientRect();
    const next = anchorAt(
      (event.clientX - photo.left) / photo.width,
      (event.clientY - photo.top) / photo.height,
    );
    if (next.across !== anchor.across || next.down !== anchor.down)
      change({ anchor: next });
  };

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="absolute" style={onPage(place, ratio)}>
        <div
          className="pointer-events-auto absolute cursor-move touch-none"
          style={{
            left: percent(area.left, whole.width),
            top: percent(area.top, whole.height),
            width: percent(area.width, whole.width),
            height: percent(area.height, whole.height),
          }}
          onPointerDown={(event) => {
            if (event.button !== 0) return;
            // The photo below would move.
            event.stopPropagation();
            event.currentTarget.setPointerCapture(event.pointerId);
          }}
          onPointerMove={drag}
        >
          <PhotoCanvas
            bitmap={bitmap}
            label={t("watermark.onPhoto")}
            className="h-full w-full"
          />
        </div>
      </div>
    </div>
  );
}
