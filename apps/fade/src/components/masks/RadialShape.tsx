import type { ShapeView } from "../../lib/masks/shape-view";
import type { Pull, RadialMask, RadialPart } from "../../lib/masks/shapes";
import { beyond, onScreen } from "../../lib/masks/shape-view";
import {
  aroundRadial,
  placeOnRadial,
  pullRadial,
  RadialEnds,
} from "../../lib/masks/shapes";
import { lineThrough } from "../../lib/retouch/marks";
import { ShapeDot } from "./ShapeDot";
import { ShapeLine } from "./ShapeLine";

/** From the top to what turns the mask, in pixels of the page. */
const Stem = 32;

interface RadialShapeProps {
  mask: RadialMask;
  view: ShapeView;
  onChange: (mask: RadialMask) => void;
}

/** The edge of a radial mask, where it starts to fade, and its ends. */
export function RadialShape({ mask, view, onChange }: RadialShapeProps) {
  const { aspect, ratio } = view;
  const hold = (part: RadialPart) => () => (pull: Pull) =>
    onChange(pullRadial(mask, part, pull));
  const center = onScreen(view, mask);
  const top = onScreen(view, placeOnRadial(mask, RadialEnds.top, aspect));
  const handle = beyond(center, top, Stem * ratio);
  return (
    <>
      <path
        d={lineThrough([top, handle])}
        strokeWidth={1.5}
        vectorEffect="non-scaling-stroke"
      />
      <ShapeLine
        part="fade"
        view={view}
        places={aroundRadial(mask, 1 - mask.softness, aspect)}
        isFaint
        onHold={hold("fade")}
      />
      <ShapeLine
        part="edge"
        view={view}
        places={aroundRadial(mask, 1, aspect)}
        onHold={hold("edge")}
      />
      <ShapeDot part="center" view={view} at={center} onHold={hold("center")} />
      {(["left", "right", "top", "bottom"] as const).map((part) => (
        // After the middle, so that one that is tiny can still be made larger.
        <ShapeDot
          key={part}
          part={part}
          view={view}
          at={onScreen(view, placeOnRadial(mask, RadialEnds[part], aspect))}
          onHold={hold(part)}
        />
      ))}
      <ShapeDot part="turn" view={view} at={handle} onHold={hold("turn")} />
    </>
  );
}
