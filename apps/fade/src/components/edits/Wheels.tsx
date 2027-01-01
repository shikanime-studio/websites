import type { RenderPlugin } from "@shikanime-studio/images";
import type { ReactNode } from "react";
import type { Wheel } from "../../lib/edits/grading-points";
import type { Changes, Values } from "../../lib/edits/plot-points";
import { useWords } from "../../i18n/messages";
import { useModuleWords } from "../../i18n/module-words";
import { isThere, placeIn, pointOfWheel } from "../../lib/edits/grading-points";
import { ColorWheel } from "./ColorWheel";
import { PointName } from "./PointName";
import { ToneStrip } from "./ToneStrip";

interface WheelsProps {
  plugin: RenderPlugin;
  wheels: readonly Wheel[];
  values: Values;
  /** What someone called them, by parameter. */
  names: Readonly<Record<string, string>>;
  onGroup: (group: string) => void;
  onSet: (changes: Changes) => void;
}

/** Those that people add to keep their size. Others leave no row half empty. */
const columnsFor = (wheels: readonly Wheel[]) => {
  if (wheels.length === 1) return "grid-cols-1";
  const canGrow = wheels.some(({ place }) => place !== undefined);
  return canGrow || wheels.length % 3 === 0 ? "grid-cols-3" : "grid-cols-2";
};

/** The wheels of a plugin that are there, from dark to light if they have tones. */
export function Wheels({
  plugin,
  wheels,
  values,
  names,
  onGroup,
  onSet,
}: WheelsProps) {
  const t = useWords();
  const words = useModuleWords();
  const nameOf = (wheel: Wheel) => names[wheel.amount] ?? words.control(wheel);
  const points = wheels.map((wheel) => pointOfWheel(wheel, plugin));
  const shown = wheels
    .map((wheel, i) => ({ wheel, point: points[i]! }))
    .filter(({ point }) => isThere(point, values))
    .sort((a, b) => placeIn(a.point, values) - placeIn(b.point, values));
  return (
    <>
      <div className={`grid gap-3 ${columnsFor(wheels)}`}>
        {shown.map(({ wheel, point }) => (
          <OneWheel
            key={wheel.label}
            {...{ wheel, values, onGroup, onSet }}
            label={nameOf(wheel)}
          >
            <PointName module={plugin.id} point={point} name={nameOf(wheel)}>
              {nameOf(wheel)}
            </PointName>
          </OneWheel>
        ))}
      </div>
      <ToneStrip
        id={{ module: plugin.id, label: "tones", group: undefined }}
        label={t("strip.wheels")}
        {...{ points, values, onSet }}
        nameOf={(param) => {
          const wheel = wheels.find(({ amount }) => amount === param);
          return wheel ? nameOf(wheel) : param;
        }}
      />
    </>
  );
}

interface OneWheelProps extends Pick<
  WheelsProps,
  "onGroup" | "onSet" | "values"
> {
  wheel: Wheel;
  label: string;
  children: ReactNode;
}

function OneWheel({
  wheel: { group, hue, amount, level },
  label,
  values,
  onGroup,
  onSet,
  children,
}: OneWheelProps) {
  return (
    <ColorWheel
      label={label}
      hue={values[hue]!}
      amount={values[amount]!}
      level={level === undefined ? undefined : values[level]!}
      onPull={(turns, reach) => onSet({ [hue]: turns, [amount]: reach })}
      onLevel={(value) => level !== undefined && onSet({ [level]: value })}
      onTake={() => group !== undefined && onGroup(group)}
    >
      {children}
    </ColorWheel>
  );
}
