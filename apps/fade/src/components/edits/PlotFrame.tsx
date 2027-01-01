import type { CurveControl, Ground } from "@shikanime-studio/images";
import type { ComponentProps } from "react";
import { useAtomValue } from "@effect/atom-react";
import { measureColor } from "@shikanime-studio/images";
import { pointedColorAtom } from "../../lib/scopes/scope-atoms";
import { PlotGround } from "./PlotGround";

type Axis = CurveControl["axis"];

interface PlotFrameProps extends ComponentProps<"svg"> {
  axis: Axis;
  /**
   * What a curve that does nothing is: a diagonal, or a level line. A `strip` has
   * none, and is only for places from left to right.
   */
  from: "diagonal" | "level" | "strip";
  /** It is 100 wide. */
  height: number;
  /** The colors behind it. */
  ground: Ground | undefined;
}

/** What the places from left to right stand for, as colors under the plot. */
const Grounds: Readonly<Record<Axis, string>> = {
  tone: "linear-gradient(to right, black, white)",
  saturation: "linear-gradient(to right, #808080, #ff4d00)",
  hue: "linear-gradient(to right, #f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00)",
};

/** Quarters, and what a curve that does nothing is. */
function linesOf(from: PlotFrameProps["from"], height: number) {
  if (from === "strip") return "";
  const quarters = [0.25, 0.5, 0.75]
    .map((share) => `M${share * 100},0V${height}M0,${height * share}H100`)
    .join("");
  return from === "level" ? quarters : `${quarters}M0,${height}L100,0`;
}

/** What is around a curve, and behind it. There are 4 more on every side. */
export function PlotFrame({
  axis,
  from,
  height,
  ground,
  children,
  ...svg
}: PlotFrameProps) {
  return (
    <div className="border-border border bg-black">
      <div className="relative">
        {/* As large as the plot in its margin. */}
        <div
          className="absolute"
          style={{
            inset: `${400 / (height + 8)}% ${400 / 108}%`,
          }}
        >
          {from === "strip" && (
            <div className="h-full" style={{ background: Grounds[axis] }} />
          )}
          {ground && <PlotGround ground={ground} />}
        </div>
        <svg
          {...svg}
          viewBox={`-4 -4 108 ${height + 8}`}
          className="relative block w-full touch-none overflow-visible"
        >
          <path
            d={linesOf(from, height)}
            className="stroke-white/25"
            strokeWidth={0.5}
            fill="none"
          />
          <PointedLine axis={axis} height={height} />
          {children}
        </svg>
      </div>
      {from !== "strip" && (
        <div
          className="mx-[3.7%] mb-1 h-1"
          style={{ background: Grounds[axis] }}
        />
      )}
    </div>
  );
}

/** Where the color under the pointer is on the curve. */
function PointedLine({ axis, height }: { axis: Axis; height: number }) {
  const pointed = useAtomValue(pointedColorAtom);
  if (!pointed) return null;
  const { hue, chroma, brightness } = measureColor(pointed.color);
  // A gray has no hue.
  if (axis === "hue" && chroma < 0.02) return null;
  const x = { hue, saturation: chroma, tone: brightness }[axis] * 100;
  return (
    <path
      data-mark
      d={`M${x},0V${height}`}
      className="stroke-white/70"
      strokeWidth={0.75}
      strokeDasharray="2 2"
    />
  );
}
