import type { ParamSpec } from "@shikanime-studio/images";
import type { ReactNode } from "react";
import { useAtomSet } from "@effect/atom-react";
import { memo } from "react";
import { editActionAtom } from "../../lib/edits/edits-atoms";
import { Slider } from "../controls/Slider";

interface ParamSliderProps {
  label: string;
  /** Its label, for one that can be called something else. */
  named?: ReactNode;
  module: string;
  param: string;
  spec: ParamSpec;
  value: number;
  /** Where it does nothing, if that is not its default. */
  rest?: number;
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
    named,
    module,
    param,
    spec,
    value,
    rest = spec.default,
    track,
    whyNot,
  }: ParamSliderProps) => {
    const dispatch = useAtomSet(editActionAtom);
    const set = (next: number) =>
      dispatch({ _tag: "adjust", module, param, value: next });
    return (
      <Slider
        label={label}
        named={named}
        tool={module}
        param={param}
        whyNot={whyNot}
        min={spec.min}
        max={spec.max}
        step={spec.step}
        value={value}
        usual={rest}
        track={track}
        onChange={set}
        onDoubleClick={() => set(rest)}
      />
    );
  },
);
