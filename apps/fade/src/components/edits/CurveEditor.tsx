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
  from: "diagonal" | "level" | "strip";
  /** Of its plot, which is 100 wide. */
  height: number;
  ground: Ground | undefined;
  color: string;
  curve: PlotCurve;
  /** Where a point is and what it does, in words and as a number. */
  say: (point: PlotPoint) => Said;
  /** What a point is called, where no slider says it. */
  nameOf?: (point: PlotPoint) => string;
  onSet: (changes: Changes) => void;
  /** Its line, and what else is under its points. */
  children: ReactNode;
}

/** The point that is held, if it is one of this curve. */
function useChosenSlot(id: CurveId) {
  const [held, hold] = useAtom(chosenPointAtom);
  const chosen = held && sameCurve(held.curve, id) ? held.slot : null;
  const choose = (slot: number | null) =>
    hold(slot === null ? null : { curve: id, slot });
  return [chosen, choose] as const;
}

/** A plot of a curve whose points are pulled at, and what to do with them. */
export function CurveEditor({ children, ...editor }: CurveEditorProps) {
  const { id, label, curve, from, say, onSet } = editor;
  const [chosen, choose] = useChosenSlot(id);
  const remove = (slot: number) => {
    onSet(curve.remove(slot));
    choose(null);
  };
  const chosenPoint = curve.points.find(({ slot }) => slot === chosen);
  return (
    <div className="flex flex-col gap-1">
      <Plot
        {...editor}
        {...{ chosen, onChoose: choose, onRemove: remove }}
        onPutBack={(slot) => onSet(curve.putBack(slot))}
      >
        {children}
      </Plot>
      <CurvePointBar
        id={id}
        name={label}
        curve={curve}
        kind={from === "strip" ? "strip" : "curve"}
        chosen={chosenPoint}
        said={chosenPoint && say(chosenPoint).text}
        onAdd={({ slot, changes }) => {
          onSet(changes);
          choose(slot);
        }}
        onRemove={remove}
        onRestore={onSet}
      />
    </div>
  );
}

interface PlotProps extends Omit<CurveEditorProps, "id"> {
  chosen: number | null;
  onChoose: (slot: number | null) => void;
  onRemove: (slot: number) => void;
  onPutBack: (slot: number) => void;
}

/** On a phone all of it fits, with room beside it to scroll by. */
const roomFor = (height: number) =>
  height < 100
    ? "max-md:portrait:px-6"
    : "max-md:portrait:mx-auto max-md:portrait:max-w-[28dvh]";

function Plot({ children, ...plot }: PlotProps) {
  const { label, height, axis, from, ground, color, curve, chosen } = plot;
  const { say, nameOf, onSet, onChoose, onRemove, onPutBack } = plot;
  const drag = useCurveDrag({ curve, height, onSet, onChoose, onPutBack });
  const { points } = curve;
  return (
    <div className={`w-full ${roomFor(height)}`}>
      <PlotFrame
        role="group"
        aria-label={label}
        {...{ height, axis, from, ground }}
        {...drag}
      >
        {children}
        {points.map((point, i) => (
          <CurveHandle
            key={point.slot}
            {...{ point, color, height, said: say(point) }}
            name={nameOf?.(point)}
            {...{ number: i + 1, count: points.length }}
            state={point.slot === chosen ? "chosen" : "idle"}
            onChoose={() => onChoose(point.slot)}
            onMove={(to) => onSet(curve.move(point.slot, to))}
            onRemove={() => onRemove(point.slot)}
          />
        ))}
      </PlotFrame>
    </div>
  );
}
