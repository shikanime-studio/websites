import type { CurveControl, Ground } from "@shikanime-studio/images";
import type { ReactNode } from "react";
import type { CurveId } from "../../lib/edits/curve-picks";
import type {
  Changes,
  PlotCurve,
  PlotPoint,
  Said,
} from "../../lib/edits/plot-points";
import { useAtom } from "@effect/atom-react";
import { useCurveDrag } from "../../hooks/edits/useCurveDrag";
import { sameCurve } from "../../lib/edits/curve-picks";
import { chosenPointAtom } from "../../lib/edits/edits-atoms";
import { CurveHandle } from "./CurveHandle";
import { CurvePointBar } from "./CurvePointBar";
import { PlotFrame } from "./PlotFrame";

interface CurveEditorProps {
  id: CurveId;
  label: string;
  axis: CurveControl["axis"];
  from: "diagonal" | "level";
  /** Of its plot, which is 100 wide. */
  height: number;
  ground: Ground | undefined;
  color: string;
  curve: PlotCurve;
  /** Where a point is and what it does, in words and as a number. */
  say: (point: PlotPoint) => Said;
  onSet: (changes: Changes) => void;
  /** Its line, and what else is under its points. */
  children: ReactNode;
}

/** A plot of a curve whose points are pulled at, and what to do with them. */
export function CurveEditor({
  id,
  label,
  height,
  color,
  curve,
  say,
  onSet,
  children,
  ...frame
}: CurveEditorProps) {
  const [held, hold] = useAtom(chosenPointAtom);
  const chosen = held && sameCurve(held.curve, id) ? held.slot : null;
  const setChosen = (slot: number | null) =>
    hold(slot === null ? null : { curve: id, slot });
  const { points } = curve;
  const remove = (slot: number) => {
    onSet(curve.remove(slot));
    setChosen(null);
  };
  const drag = useCurveDrag({
    ...{ curve, height, onSet },
    ...{ onChoose: setChosen, onRemove: remove },
  });
  const chosenPoint = points.find(({ slot }) => slot === chosen);

  return (
    <div className="flex flex-col gap-1">
      {/* On a phone all of it fits, with room beside it to scroll by. */}
      <div
        className={`w-full ${height < 100 ? "max-md:portrait:px-6" : "max-md:portrait:mx-auto max-md:portrait:max-w-[28dvh]"}`}
      >
        <PlotFrame
          role="group"
          aria-label={label}
          height={height}
          {...frame}
          {...drag}
        >
          {children}
          {points.map((point, i) => (
            <CurveHandle
              key={point.slot}
              {...{ point, color, height, said: say(point) }}
              {...{ number: i + 1, count: points.length }}
              state={point.slot === chosen ? "chosen" : "idle"}
              onChoose={() => setChosen(point.slot)}
              onMove={(to) => onSet(curve.move(point.slot, to))}
              onRemove={() => remove(point.slot)}
            />
          ))}
        </PlotFrame>
      </div>
      <CurvePointBar
        id={id}
        name={label}
        curve={curve}
        chosen={chosenPoint}
        said={chosenPoint && say(chosenPoint).text}
        onAdd={({ slot, changes }) => {
          onSet(changes);
          setChosen(slot);
        }}
        onRemove={remove}
      />
    </div>
  );
}
