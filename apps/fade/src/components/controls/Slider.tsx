import type { CSSProperties } from "react";
import { Slider as AstryxSlider } from "@astryxdesign/core/Slider";
import { Text } from "@astryxdesign/core/Text";
import { useRef } from "react";
import { useSought } from "../../hooks/workspace/useSought";
import { SliderAttribute, sliderId } from "../../lib/pointing/whereabouts";
import { SliderValue } from "./SliderValue";

const tint = (
  gradient: string,
): CSSProperties & { "--slider-track": string } => ({
  "--slider-track": gradient,
});

export function Slider({
  label,
  value,
  min,
  max,
  step,
  onChange,
  onDoubleClick,
  tool,
  param,
  whyNot,
  track,
  usual,
}: {
  label: string;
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
}) {
  const ref = useRef<HTMLDivElement>(null);
  useSought(ref, tool, param);
  return (
    // Across, a finger moves the slider. Up and down, it scrolls the panel.
    <div
      ref={ref}
      {...(tool !== undefined &&
        param !== undefined && { [SliderAttribute]: sliderId(tool, param) })}
      className="flex touch-pan-y flex-col gap-1"
      onDoubleClick={() => {
        if (onDoubleClick) {
          onDoubleClick();
        }
      }}
    >
      <div className="flex justify-between">
        <Text type="label" color="secondary">
          {label}
        </Text>
        <SliderValue
          {...{ label, value, min, max, onChange }}
          isDisabled={whyNot !== undefined}
        />
      </div>
      <AstryxSlider
        label={label}
        isLabelHidden
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={onChange}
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
    </div>
  );
}
