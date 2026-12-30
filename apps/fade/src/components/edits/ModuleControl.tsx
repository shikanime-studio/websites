import type { Control, RenderPlugin } from "@shikanime-studio/images";
import type { LevelsOf } from "./PlotLevels";
import { valuesOf } from "@shikanime-studio/images";
import { useModuleWords } from "../../i18n/module-words";
import { ColorWheel } from "./ColorWheel";
import { LevelCurve } from "./LevelCurve";
import { ToneCurve } from "./ToneCurve";

const CurveColors: Readonly<Record<string, string>> = {
  Red: "#ff5c5c",
  Green: "#4ade80",
  Blue: "#60a5fa",
};

const LevelsOfGroup: Readonly<Record<string, LevelsOf>> = {
  Red: "r",
  Green: "g",
  Blue: "b",
};

interface ModuleControlsProps {
  plugin: RenderPlugin;
  values: Readonly<Record<string, number>>;
  /** The parameters whose sliders are on screen. */
  group: string;
  onGroup: (group: string) => void;
  onChange: (param: string, value: number) => void;
}

/** No wheel has a row that it doesn't fill. */
const wheelColumns = (count: number) => {
  if (count === 1) return "grid-cols-1";
  return count % 3 === 0 ? "grid-cols-3" : "grid-cols-2";
};

/** Everything that a plugin has to drag: its wheels, and the curve of a group. */
export function ModuleControl({
  plugin,
  values,
  group,
  onGroup,
  onChange,
}: ModuleControlsProps) {
  const words = useModuleWords();
  const controls = plugin.controls ?? [];
  const wheels = controls.filter(
    (control): control is Extract<Control, { kind: "wheel" }> =>
      control.kind === "wheel",
  );
  const shown = controls.filter(
    (control) => (control.group ?? group) === group,
  );
  const colorOf = (of: string) => CurveColors[of] ?? "white";
  const color = colorOf(group);
  const onSet = (changes: Readonly<Record<string, number>>) => {
    for (const [param, value] of Object.entries(changes)) {
      if (values[param] !== value) onChange(param, value);
    }
  };
  return (
    <>
      {wheels.length > 0 && (
        <div className={`grid gap-4 ${wheelColumns(wheels.length)}`}>
          {wheels.map((wheel) => {
            const { label, group: own, hue, amount, level } = wheel;
            return (
              <ColorWheel
                key={label}
                label={words.control(wheel)}
                hue={values[hue]!}
                amount={values[amount]!}
                level={level === undefined ? undefined : values[level]!}
                onPull={(turns, reach) => {
                  onChange(hue, turns);
                  onChange(amount, reach);
                }}
                onLevel={(value) =>
                  level !== undefined && onChange(level, value)
                }
                onTake={() => own !== undefined && onGroup(own)}
              />
            );
          })}
        </div>
      )}
      {shown.map((control) => {
        const { kind, label } = control;
        if (kind === "points") {
          return (
            <ToneCurve
              // Which point is chosen is of one curve.
              key={`${label} ${group}`}
              label={words.control(control)}
              defaults={valuesOf(plugin.params)}
              levels={LevelsOfGroup[group] ?? "all"}
              others={controls.flatMap((other) =>
                other.kind === "points" && other !== control
                  ? { control: other, color: colorOf(other.group) }
                  : [],
              )}
              {...{ control, values, color, onSet }}
            />
          );
        }
        if (kind !== "curve") return null;
        return (
          <LevelCurve
            key={label}
            label={words.control(control)}
            {...{ control, values, color, onSet }}
          />
        );
      })}
    </>
  );
}
