import type { ParamSpec } from "@shikanime-studio/images";
import { useAtomSet } from "@effect/atom-react";
import { memo } from "react";
import { editActionAtom } from "../../lib/edits/edits-atoms";
import { Slider } from "../controls/Slider";

interface ParamSliderProps {
  label: string;
  /** The overlay that it changes. */
  layer: string;
  module: string;
  param: string;
  spec: ParamSpec;
  value: number;
  /** The colors or light that it leads to, if it has any to show. */
  track: string | undefined;
  /** Why it can't be moved, if it can't. */
  whyNot: string | undefined;
}

/**
 * One setting of a plugin. It is drawn anew only when it changes itself, and
 * not for each step of the one beside it.
 */
export const ParamSlider = memo(
  ({
    label,
    layer,
    module,
    param,
    spec,
    value,
    track,
    whyNot,
  }: ParamSliderProps) => {
    const dispatch = useAtomSet(editActionAtom);
    const set = (next: number) =>
      dispatch({ _tag: "adjust", layer, module, param, value: next });
    return (
      <Slider
        label={label}
        tool={module}
        param={param}
        whyNot={whyNot}
        min={spec.min}
        max={spec.max}
        step={spec.step}
        value={value}
        usual={spec.default}
        track={track}
        onChange={set}
        onDoubleClick={() => set(spec.default)}
      />
    );
  },
);
