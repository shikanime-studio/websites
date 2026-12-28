import { useAtomValue } from "@effect/atom-react";
import { brushAtom } from "../../lib/masks/brush-atoms";
import { photoToolAtom } from "../../lib/photos/tool-atom";
import { spotToolAtom } from "../../lib/retouch/retouch-atoms";
import { BrushRing } from "../masks/BrushRing";
import { SpotMarks } from "../retouch/SpotMarks";
import { ColorPointer } from "../scopes/ColorPointer";

/** The ring that shows where a spot starts to fade. */
const SpotSoftness = 0.25;

/** What the tool in hand draws over the photo. */
export function ToolMarks({ bitmap }: { bitmap: ImageBitmap }) {
  const tool = useAtomValue(photoToolAtom);
  const brush = useAtomValue(brushAtom);
  const spot = useAtomValue(spotToolAtom);
  return (
    <>
      <ColorPointer bitmap={bitmap} />
      {tool === "paint" && (
        <BrushRing size={brush.size} softness={brush.softness} />
      )}
      {tool === "heal" && (
        <>
          <SpotMarks />
          <BrushRing size={spot.size} softness={SpotSoftness} />
        </>
      )}
    </>
  );
}
