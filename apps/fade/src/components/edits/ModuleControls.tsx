import type { ModuleSettings, RenderPlugin } from "@shikanime-studio/images";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import {
  isActive,
  paramValues,
  pictureControlOf,
  slidersOf,
} from "@shikanime-studio/images";
import { useState } from "react";
import { useOwnKeys } from "../../hooks/presets/useOwnKeys";
import { useWords } from "../../i18n/messages";
import { useModuleWords } from "../../i18n/module-words";
import { editActionAtom } from "../../lib/edits/edits-atoms";
import { trackGradient } from "../../lib/edits/track-gradient";
import { isFilledAtom } from "../../lib/fill/fill-atoms";
import { hasPeopleAtom } from "../../lib/plugins/plugin-atoms";
import { soughtAtom } from "../../lib/workspace/sought-atoms";
import { PictureControl } from "../backdrops/PictureControl";
import { ShapeStatus } from "../people/ShapeStatus";
import { GroupChoice } from "./GroupChoice";
import { ModuleControl } from "./ModuleControl";
import { MoreSliders } from "./MoreSliders";
import { ParamSlider } from "./ParamSlider";

type ModuleParams = ModuleSettings[string];

/** What a plugin has to set, a group at a time where it has many. */
export function ModuleControls({
  plugin,
  id,
  settings,
  shown: shownSettings,
  picture,
}: {
  plugin: RenderPlugin;
  /** The overlay that is edited. */
  id: string;
  settings: ModuleParams;
  /** Where its sliders are, which can be those of a preset that is tried. */
  shown: ModuleParams;
  /** What it draws with, if that was chosen. */
  picture: string | undefined;
}) {
  const t = useWords();
  const modules = useModuleWords();
  const dispatch = useAtomSet(editActionAtom);
  const values = paramValues(plugin, { [plugin.id]: shownSettings });
  const ownKeys = useOwnKeys();
  const params = slidersOf(plugin);
  const { groups, group, setGroup, sought } = useParamGroups(plugin);
  const shown = params.filter(([, spec]) => (spec.group ?? "") === group);
  const plain = shown.filter(([, { place }]) => place !== "folded");
  const folded = shown.filter(([, { place }]) => place === "folded");
  const hasPictures = pictureControlOf(plugin)?.group === group;
  const isFilled = useAtomValue(isFilledAtom);
  const ownPicture = isFilled ? undefined : picture;
  const whyNot = useHurdle(plugin, hasPictures && ownPicture === undefined);
  const set = (param: string, value: number) =>
    dispatch({ _tag: "adjust", module: plugin.id, param, value });
  const sliderOf = ([param, spec]: (typeof params)[number]) => (
    <ParamSlider
      key={param}
      label={modules.param(plugin, param)}
      module={plugin.id}
      param={param}
      spec={spec}
      value={values[param]!}
      track={spec.track && trackGradient(spec.track(values))}
      whyNot={whyNot}
    />
  );

  return (
    <div className="flex flex-col gap-2 max-md:portrait:gap-4" {...ownKeys}>
      <ModuleControl
        plugin={plugin}
        values={values}
        group={group}
        onGroup={setGroup}
        onChange={set}
      />
      <GroupChoice
        plugin={plugin}
        groups={groups}
        value={group}
        onChange={setGroup}
      />
      {hasPictures && (
        <PictureControl
          plugin={plugin}
          layer={id}
          picture={ownPicture}
          whyNot={isFilled ? t("fill.hurdle.otherPicture") : undefined}
        />
      )}
      {plain.map(sliderOf)}
      {folded.length > 0 && (
        <MoreSliders
          key={group}
          wanted={folded.some(([, spec]) => spec === sought) ? "one" : "none"}
        >
          {folded.map(sliderOf)}
        </MoreSliders>
      )}
      {plugin.kind === "shape" &&
        isActive(plugin, { [plugin.id]: settings }) && (
          <ShapeStatus of={plugin.of} />
        )}
    </div>
  );
}

/** Why its sliders do nothing now, if that is so. */
function useHurdle(plugin: RenderPlugin, needsPicture: boolean) {
  const t = useWords();
  const hasPeople = useAtomValue(hasPeopleAtom);
  if (needsPicture) return t("backdrop.none");
  if (plugin.kind === "shape" && !hasPeople) return t("people.off");
  return undefined;
}

/** The groups of what can be set, and the one on show. */
function useParamGroups(plugin: RenderPlugin) {
  const specs = Object.values(plugin.params);
  const groups = [...new Set(specs.map((spec) => spec.group ?? ""))];
  const [group, setGroup] = useState(groups[0]!);
  const sought = useAtomValue(soughtAtom);
  const soughtSpec =
    sought?.tool === plugin.id ? plugin.params[sought.param ?? ""] : undefined;
  const soughtGroup = soughtSpec && (soughtSpec.group ?? "");
  if (soughtGroup !== undefined && soughtGroup !== group) setGroup(soughtGroup);
  return { groups, group, setGroup, sought: soughtSpec };
}
