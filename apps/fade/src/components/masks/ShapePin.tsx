import type { KeyboardEvent } from "react";
import type { ShapedStep } from "../../lib/masks/shape-atoms";
import type { ShapeView } from "../../lib/masks/shape-view";
import { useAtomSet } from "@effect/atom-react";
import { useScopeHint } from "../../hooks/masks/useScopeHint";
import { useEditWords } from "../../i18n/edit-words";
import { useWords } from "../../i18n/messages";
import { editActionAtom } from "../../lib/edits/edits-atoms";
import { inFrame, onScreen } from "../../lib/masks/shape-view";
import { alongLine, gripsOf } from "../../lib/masks/shapes";

/** As far from the middle as a finger may be. */
const Room = 18;

/** Where a shape is, for one that is not drawn. */
function middleOf({ mask }: ShapedStep, view: ShapeView) {
  if (mask.kind === "radial") return mask;
  const places = alongLine(mask);
  return places[gripsOf(places.map((at) => inFrame(view, at))).middle]!;
}

/** A step that is not chosen, to choose where it is on the photo. */
export function ShapePin({
  step,
  view,
}: {
  step: ShapedStep;
  view: ShapeView;
}) {
  const t = useWords();
  const { step: nameOf } = useEditWords();
  const dispatch = useAtomSet(editActionAtom);
  const { onPointerDown, ...hint } = useScopeHint(step.id);
  const choose = () => dispatch({ _tag: "select", id: step.id });
  const { x: cx, y: cy } = onScreen(view, middleOf(step, view));
  const { ratio } = view;
  return (
    <g
      {...hint}
      role="button"
      tabIndex={0}
      aria-label={t("step.pin", { name: nameOf(step.name) })}
      className="cursor-pointer"
      onPointerDown={(event) => {
        // The photo below would take the pointer.
        event.stopPropagation();
        onPointerDown(event);
      }}
      onClick={choose}
      onKeyDown={(event: KeyboardEvent) => {
        if (event.key !== "Enter" && event.key !== " ") return;
        event.preventDefault();
        choose();
      }}
    >
      <circle
        {...{ cx, cy }}
        r={5 * ratio}
        fill="black"
        strokeWidth={2 * ratio}
      />
      <circle
        {...{ cx, cy }}
        r={Room * ratio}
        stroke="none"
        pointerEvents="all"
      />
    </g>
  );
}
