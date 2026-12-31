import type { Control, RenderPlugin } from "@shikanime-studio/images";
import { valuesOf } from "@shikanime-studio/images";
import { useModuleWords } from "../../i18n/module-words";
import { channelOf } from "../../lib/edits/curve-picks";
import { ColorWheel } from "./ColorWheel";
import { LevelCurve } from "./LevelCurve";
import { ToneCurve } from "./ToneCurve";

const CurveColors: Readonly<Record<string, string>> = {
  Brightness: "#facc15",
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

/** No wheel has a row that it doesn't fill. */
const wheelColumns = (count: number) => {
  if (count === 1) return "grid-cols-1";
  return count % 3 === 0 ? "grid-cols-3" : "grid-cols-2";
};

type Wheel = Extract<Control, { kind: "wheel" }>;

const isWheel = (control: Control): control is Wheel =>
  control.kind === "wheel";

const colorOf = (group: string) => CurveColors[group] ?? "white";

/** Everything that a plugin has to drag: its wheels, and the curve of a group. */
export function ModuleControl(props: ModuleControlsProps) {
  const { plugin, group } = props;
  const controls = plugin.controls ?? [];
  const wheels = controls.filter(isWheel);
  const shown = controls.filter(
    (control) => (control.group ?? group) === group,
  );
  return (
    <>
      {wheels.length > 0 && <Wheels {...props} wheels={wheels} />}
      {shown.map((control) => (
        <Curve
          // Which point is chosen is of one curve.
          key={
            control.kind === "points"
              ? `${control.label} ${group}`
              : control.label
          }
          {...props}
          control={control}
        />
      ))}
    </>
  );
}

function Wheels({
  wheels,
  values,
  onGroup,
  onChange,
}: ModuleControlsProps & { wheels: readonly Wheel[] }) {
  const words = useModuleWords();
  return (
    <div className={`grid gap-4 ${wheelColumns(wheels.length)}`}>
      {wheels.map((wheel) => {
        const { label, group, hue, amount, level } = wheel;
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
            onLevel={(value) => level !== undefined && onChange(level, value)}
            onTake={() => group !== undefined && onGroup(group)}
          />
        );
      })}
    </div>
  );
}

function Curve({
  plugin,
  control,
  values,
  group,
  onChange,
}: ModuleControlsProps & { control: Control }) {
  const words = useModuleWords();
  const onSet = (changes: Readonly<Record<string, number>>) => {
    for (const [param, value] of Object.entries(changes)) {
      if (values[param] !== value) onChange(param, value);
    }
  };
  const shared = {
    ...{ module: plugin.id, label: words.control(control) },
    ...{ values, color: colorOf(group), onSet },
  };
  if (control.kind === "curve") {
    return <LevelCurve control={control} {...shared} />;
  }
  if (control.kind !== "points") return null;
  return (
    <ToneCurve
      control={control}
      defaults={valuesOf(plugin.params)}
      levels={channelOf(group)}
      others={(plugin.controls ?? []).flatMap((other) =>
        other.kind === "points" && other !== control
          ? { control: other, color: colorOf(other.group) }
          : [],
      )}
      {...shared}
    />
  );
}
