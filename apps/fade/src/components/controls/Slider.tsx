import type { CSSProperties, ReactNode } from "react";
import { Slider as AstryxSlider } from "@astryxdesign/core/Slider";
import { Text } from "@astryxdesign/core/Text";
import { useRef } from "react";
import { useSought } from "../../hooks/workspace/useSought";
import { SliderAttribute, sliderId } from "../../lib/pointing/marks";
import { SliderValue } from "./SliderValue";

const tint = (
  gradient: string,
): CSSProperties & { "--slider-track": string } => ({
  "--slider-track": gradient,
});

interface SliderProps {
  label: string;
  /** What stands for the label, such as one that can be changed. */
  named?: ReactNode;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
  onDoubleClick?: () => void;
  /** What the search calls it. */
  tool?: string;
  param?: string;
  /** Why it can't be moved, if it can't. */
  whyNot?: string | undefined;
  /** The colors it leads to, as `trackGradient` says them. */
  track?: string | undefined;
  /** Where it does nothing, marked on a track of colors. */
  usual?: number;
}

export function Slider({
  tool,
  param,
  named,
  onDoubleClick,
  ...slider
}: SliderProps) {
  const { label, value, min, max, onChange, whyNot } = slider;
  const ref = useRef<HTMLDivElement>(null);
  useSought(ref, tool, param);
  return (
    // Across, a finger moves the slider. Up and down, it scrolls the panel.
    <div
      ref={ref}
      {...(tool !== undefined &&
        param !== undefined && { [SliderAttribute]: sliderId(tool, param) })}
      className="flex touch-pan-y flex-col gap-1"
      onDoubleClick={() => onDoubleClick?.()}
    >
      <div className="flex justify-between gap-2">
        {named === undefined ? (
          <Text type="label" color="secondary">
            {label}
          </Text>
        ) : (
          <div className="flex min-w-0 flex-1">{named}</div>
        )}
        <SliderValue
          {...{ label, value, min, max, onChange }}
          isDisabled={whyNot !== undefined}
        />
      </div>
      <Track {...slider} />
    </div>
  );
}

function Track({
  track,
  usual,
  whyNot,
  ...slider
}: Omit<SliderProps, "named" | "onDoubleClick" | "param" | "tool">) {
  return (
    <AstryxSlider
      {...slider}
      isLabelHidden
      valueDisplay="none"
      {...(track && {
        className: "slider-tinted",
        style: tint(track),
        ...(usual !== undefined && { marks: [{ value: usual }] }),
      })}
      {...(whyNot !== undefined && {
        ...{ isDisabled: true, disabledMessage: whyNot },
      })}
    />
  );
}
