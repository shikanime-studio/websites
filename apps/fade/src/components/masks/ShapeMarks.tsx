import type { ShapedStep } from "../../lib/masks/shape-atoms";
import type { ShapeView } from "../../lib/masks/shape-view";
import type { ShapedMask } from "../../lib/masks/shapes";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { useShapeHint } from "../../hooks/masks/useScopeHint";
import { useEditWords } from "../../i18n/edit-words";
import { useWords } from "../../i18n/messages";
import { editActionAtom } from "../../lib/edits/edits-atoms";
import { shapeViewAtom, shownShapesAtom } from "../../lib/masks/shape-atoms";
import { photoToolAtom } from "../../lib/photos/tool-atom";
import { onPage } from "../../lib/photos/zoom";
import { shownPlaceAtom } from "../../lib/photos/zoom-atoms";
import { LinearShape } from "./LinearShape";
import { RadialShape } from "./RadialShape";
import { ShapePin } from "./ShapePin";

/**
 * Where the steps with a shape are on the photo, to pull at and to choose. A
 * tool that was taken goes through them.
 */
export function ShapeMarks() {
  const shown = useAtomValue(shownPlaceAtom);
  const view = useAtomValue(shapeViewAtom);
  const { chosen, others } = useAtomValue(shownShapesAtom);
  const isUnderTool = useAtomValue(photoToolAtom) !== null;
  if (!shown || !view || (!chosen && others.length === 0)) return null;
  const { place, ratio } = shown;
  return (
    // A shape can be larger than the photo, but stays off the panels.
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      <svg
        viewBox={`0 0 ${place.width} ${place.height}`}
        className={`absolute overflow-visible ${isUnderTool ? "**:pointer-events-none" : ""}`}
        style={{
          ...onPage(place, ratio),
          // Seen on a light photo as on a dark one.
          filter: "drop-shadow(0 0 1px black)",
        }}
        fill="none"
        stroke="white"
      >
        {others.map((step) => (
          <ShapePin key={step.id} step={step} view={view} />
        ))}
        {chosen && <ChosenShape key={chosen.id} step={chosen} view={view} />}
      </svg>
    </div>
  );
}

function ChosenShape({ step, view }: { step: ShapedStep; view: ShapeView }) {
  const t = useWords();
  const { step: nameOf } = useEditWords();
  const dispatch = useAtomSet(editActionAtom);
  const { id, name, mask } = step;
  const onChange = (next: ShapedMask) =>
    dispatch({ _tag: "patchLayer", id, patch: { mask: next } });
  const shape = { view, onChange };
  const hint = useShapeHint(id);
  return (
    // The sliders of the step do the same by keyboard.
    <g
      {...hint}
      role="img"
      aria-label={t("step.shape", { name: nameOf(name) })}
    >
      {mask.kind === "radial" ? (
        <RadialShape mask={mask} {...shape} />
      ) : (
        <LinearShape mask={mask} {...shape} />
      )}
    </g>
  );
}
