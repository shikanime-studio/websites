import type { ShapeView } from "../../lib/masks/shape-view";
import type { LinearMask, LinearPart } from "../../lib/masks/shapes";
import { inFrame, onScreen } from "../../lib/masks/shape-view";
import {
  alongLine,
  gripsOf,
  linesOf,
  pullLinear,
} from "../../lib/masks/shapes";
import { ShapeDot } from "./ShapeDot";
import { ShapeLine } from "./ShapeLine";

interface LinearShapeProps {
  mask: LinearMask;
  view: ShapeView;
  onChange: (mask: LinearMask) => void;
}

/** Where a linear mask starts to fade, is half as strong, and ends. */
export function LinearShape({ mask, view, onChange }: LinearShapeProps) {
  const lines = linesOf(mask);
  const places = alongLine(lines.line);
  const grips = gripsOf(places.map((at) => inFrame(view, at)));
  const pivot = places[grips.middle]!;
  const hold =
    (part: LinearPart) => () => (pull: Parameters<typeof pullLinear>[2]) =>
      onChange(pullLinear(mask, part, pull, pivot));
  const dotAt = (index: number) => onScreen(view, places[index]!);
  return (
    <>
      {(["start", "end"] as const).map((part) => (
        <ShapeLine
          key={part}
          part={part}
          view={view}
          places={alongLine(lines[part])}
          isFaint
          onHold={hold(part)}
        />
      ))}
      <ShapeLine
        part="line"
        view={view}
        places={places}
        onHold={hold("line")}
      />
      {grips.ends.map((index, i) => (
        <ShapeDot
          key={i === 0 ? "first" : "last"}
          part="turn"
          view={view}
          at={dotAt(index)}
          onHold={hold("turn")}
        />
      ))}
      <ShapeDot
        part="middle"
        view={view}
        at={dotAt(grips.middle)}
        onHold={hold("line")}
      />
    </>
  );
}
