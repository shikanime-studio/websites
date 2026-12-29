import type { Control, RenderPlugin } from "@shikanime-studio/images";
import { useModuleWords } from "../../i18n/module-words";
import { ColorWheel } from "./ColorWheel";
import { CurvePlot } from "./CurvePlot";

const CurveColors: Readonly<Record<string, string>> = {
  Red: "#ff5c5c",
  Green: "#4ade80",
  Blue: "#60a5fa",
};

interface ModuleControlsProps {
  plugin: RenderPlugin;
  values: Readonly<Record<string, number>>;
  /** The parameters whose sliders are on screen. */
  group: string;
  onGroup: (group: string) => void;
  onChange: (param: string, value: number) => void;
}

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
  const curves = controls.filter(
    (control) => control.kind === "curve" && (control.group ?? group) === group,
  );
  return (
    <>
      {wheels.length > 0 && (
        <div
          className={`grid gap-4 ${wheels.length % 3 === 0 ? "grid-cols-3" : "grid-cols-2"}`}
        >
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
      {curves.map(
        (control) =>
          control.kind === "curve" && (
            <CurvePlot
              key={control.label}
              label={words.control(control)}
              control={control}
              values={control.points.map(({ param }) => values[param]!)}
              limit={plugin.params[control.points[0]!.param]!.max}
              color={CurveColors[group] ?? "white"}
              onChange={onChange}
            />
          ),
      )}
    </>
  );
}
