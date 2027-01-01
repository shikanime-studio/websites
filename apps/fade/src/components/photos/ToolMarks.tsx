import { useAtomValue } from "@effect/atom-react";
import { useMarkKeys } from "../../hooks/masks/useMarkKeys";
import { areMarksShownAtom } from "../../lib/edits/edits-atoms";
import { brushAtom } from "../../lib/masks/brush-atoms";
import { photoToolAtom } from "../../lib/photos/tool-atom";
import { reshapeToolAtom } from "../../lib/reshape/reshape-atoms";
import { spotToolAtom } from "../../lib/retouch/retouch-atoms";
import { BrushRing } from "../masks/BrushRing";
import { ShapeMarks } from "../masks/ShapeMarks";
import { PullMark } from "../pull/PullMark";
import { SpotMarks } from "../retouch/SpotMarks";
import { ColorPointer } from "../scopes/ColorPointer";

/** The ring that shows where a spot starts to fade. */
const SpotSoftness = 0.25;
/** The same for a bend, which does about half as much there. */
const ReshapeSoftness = 0.5;

/** What the tool in hand draws over the photo. */
export function ToolMarks({ bitmap }: { bitmap: ImageBitmap }) {
  useMarkKeys();
  const areShown = useAtomValue(areMarksShownAtom);
  const tool = useAtomValue(photoToolAtom);
  const brush = useAtomValue(brushAtom);
  const spot = useAtomValue(spotToolAtom);
  const { size: reshapeSize } = useAtomValue(reshapeToolAtom);
  return (
    <>
      <ColorPointer bitmap={bitmap} />
      {areShown && <ShapeMarks />}
      {tool === "pull" && <PullMark bitmap={bitmap} />}
      {tool === "paint" && (
        <BrushRing size={brush.size} softness={brush.softness} />
      )}
      {tool === "reshape" && (
        <BrushRing size={reshapeSize} softness={ReshapeSoftness} />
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
