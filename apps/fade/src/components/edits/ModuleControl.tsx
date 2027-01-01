import type { Control, RenderPlugin } from "@shikanime-studio/images";
import type { Wheel } from "../../lib/edits/grading-points";
import type { Changes } from "../../lib/edits/plot-points";
import { valuesOf } from "@shikanime-studio/images";
import { useWords } from "../../i18n/messages";
import { useModuleWords } from "../../i18n/module-words";
import { channelOf } from "../../lib/edits/curve-picks";
import { tonesOf } from "../../lib/edits/grading-points";
import { LevelCurve } from "./LevelCurve";
import { ToneCurve } from "./ToneCurve";
import { ToneStrip } from "./ToneStrip";
import { Wheels } from "./Wheels";

const CurveColors: Readonly<Record<string, string>> = {
  Brightness: "#facc15",
  Red: "#ff5c5c",
  Green: "#4ade80",
  Blue: "#60a5fa",
};

interface ModuleControlsProps {
  plugin: RenderPlugin;
  values: Readonly<Record<string, number>>;
  /** What someone called its points and wheels, by parameter. */
  names: Readonly<Record<string, string>>;
  /** The parameters whose sliders are on screen. */
  group: string;
  onGroup: (group: string) => void;
  onChange: (param: string, value: number) => void;
}

const isWheel = (control: Control): control is Wheel =>
  control.kind === "wheel";

const colorOf = (group: string) => CurveColors[group] ?? "white";

/** Everything that a plugin has to drag: its wheels, and the curve of a group. */
export function ModuleControl(props: ModuleControlsProps) {
  const { plugin, values, group, onChange } = props;
  const controls = plugin.controls ?? [];
  const wheels = controls.filter(isWheel);
  const shown = controls.filter(
    (control) => (control.group ?? group) === group,
  );
  const onSet = (changes: Changes) => {
    for (const [param, value] of Object.entries(changes)) {
      if (values[param] !== value) onChange(param, value);
    }
  };
  return (
    <>
      {wheels.length > 0 && <Wheels {...props} wheels={wheels} onSet={onSet} />}
      {shown.map((control) => (
        <Curve
          // Which point is chosen is of one curve.
          key={
            control.kind === "points"
              ? `${control.label} ${group}`
              : control.label
          }
          {...props}
          {...{ control, onSet }}
        />
      ))}
    </>
  );
}

interface CurveProps extends Omit<ModuleControlsProps, "onChange" | "onGroup"> {
  control: Control;
  onSet: (changes: Changes) => void;
}

function Curve({ plugin, control, values, names, group, onSet }: CurveProps) {
  const t = useWords();
  const words = useModuleWords();
  const shared = {
    ...{ module: plugin.id, label: words.control(control) },
    ...{ values, color: colorOf(group), onSet },
  };
  if (control.kind === "curve") {
    return <LevelCurve control={control} {...shared} />;
  }
  if (control.kind !== "points") return null;
  return (
    <>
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
      <ToneStrip
        id={{ module: plugin.id, label: `${control.label} tones`, group }}
        label={t("strip.sliders")}
        points={tonesOf(control)}
        nameOf={(param) => names[param] ?? words.param(plugin, param)}
        {...{ values, onSet }}
      />
    </>
  );
}
