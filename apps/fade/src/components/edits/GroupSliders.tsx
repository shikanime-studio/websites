import type {
  ModuleSettings,
  ParamSpec,
  RenderPlugin,
} from "@shikanime-studio/images";
import { useAtomValue } from "@effect/atom-react";
import { paramValues, slidersOf } from "@shikanime-studio/images";
import { useWords } from "../../i18n/messages";
import { useModuleWords } from "../../i18n/module-words";
import {
  curveParamsOf,
  isUsable,
  toneOf,
  wheelWith,
} from "../../lib/edits/grading-points";
import { trackGradient } from "../../lib/edits/track-gradient";
import { hasPeopleAtom } from "../../lib/plugins/plugin-atoms";
import { MoreSliders } from "./MoreSliders";
import { ParamSlider } from "./ParamSlider";
import { PointSliders } from "./PointSliders";

interface GroupSlidersProps {
  plugin: RenderPlugin;
  group: string;
  /** What the search goes to, if it is one of this plugin. */
  sought: ParamSpec | undefined;
  /** Where they are, which can be where a preset that is tried has them. */
  shown: ModuleSettings[string];
  /** What someone called its points and wheels, by parameter. */
  names: Readonly<Record<string, string>>;
  isWithoutPicture: boolean;
}

/** Why its sliders can't be moved, if they can't. */
function useWhyNot(plugin: RenderPlugin, isWithoutPicture: boolean) {
  const t = useWords();
  const hasPeople = useAtomValue(hasPeopleAtom);
  if (isWithoutPicture) return t("backdrop.none");
  if (plugin.kind === "shape" && !hasPeople) return t("people.off");
  return undefined;
}

/** What a slider is called: after its wheel, if that has a name of its own. */
function useSliderLabel(
  plugin: RenderPlugin,
  names: GroupSlidersProps["names"],
) {
  const t = useWords();
  const modules = useModuleWords();
  return (param: string) => {
    const held = wheelWith(plugin, param);
    const name = held ? names[held.wheel.amount] : undefined;
    return !held || name === undefined
      ? modules.param(plugin, param)
      : t(`wheel.${held.of}`, { name });
  };
}

/** The sliders of a group, those that are seldom needed folded away. */
export function GroupSliders({
  plugin,
  group,
  sought,
  shown,
  names,
  isWithoutPicture,
}: GroupSlidersProps) {
  const labelOf = useSliderLabel(plugin, names);
  const values = paramValues(plugin, { [plugin.id]: shown });
  const whyNot = useWhyNot(plugin, isWithoutPicture);
  const ofCurves = curveParamsOf(plugin);
  const tone = (param: string) => toneOf(plugin, param, values);
  const params = slidersOf(plugin)
    .filter(
      ([param, spec]) =>
        (spec.group ?? "") === group &&
        !ofCurves.has(param) &&
        isUsable(plugin, param, values),
    )
    .sort(([a], [b]) => tone(a) - tone(b));
  const plain = params.filter(([, { place }]) => place !== "folded");
  const folded = params.filter(([, { place }]) => place === "folded");
  const sliderOf = ([param, spec]: (typeof params)[number]) => (
    <ParamSlider
      key={param}
      label={labelOf(param)}
      module={plugin.id}
      param={param}
      spec={spec}
      value={values[param]!}
      track={spec.track && trackGradient(spec.track(values))}
      whyNot={whyNot}
    />
  );
  return (
    <>
      <PointSliders {...{ plugin, group, values, names }} />
      {plain.map(sliderOf)}
      {folded.length > 0 && (
        <MoreSliders
          key={group}
          wanted={folded.some(([, spec]) => spec === sought) ? "one" : "none"}
        >
          {folded.map(sliderOf)}
        </MoreSliders>
      )}
    </>
  );
}
