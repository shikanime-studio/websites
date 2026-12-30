import type { ModuleSettings, RenderPlugin } from "@shikanime-studio/images";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@astryxdesign/core/SegmentedControl";
import { Text } from "@astryxdesign/core/Text";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import {
  isActive,
  paramValues,
  pictureControlOf,
  slidersOf,
} from "@shikanime-studio/images";
import { useState } from "react";
import { useWords } from "../../i18n/messages";
import { useModuleWords } from "../../i18n/module-words";
import { editActionAtom } from "../../lib/edits/edits-atoms";
import { trackGradient } from "../../lib/edits/track-gradient";
import { hasPeopleAtom } from "../../lib/plugins/plugin-atoms";
import { soughtAtom } from "../../lib/workspace/sought-atoms";
import { PictureControl } from "../backdrops/PictureControl";
import { Slider } from "../controls/Slider";
import { FaceStatus } from "../people/FaceStatus";
import { ModuleControl } from "./ModuleControl";

type ModuleParams = ModuleSettings[string];

/** What a plugin has to set, a group at a time where it has many. */
export function ModuleControls({
  plugin,
  id,
  settings,
  picture,
}: {
  plugin: RenderPlugin;
  /** The overlay that it changes. */
  id: string;
  settings: ModuleParams;
  /** What it draws with, if that was chosen. */
  picture: string | undefined;
}) {
  const t = useWords();
  const modules = useModuleWords();
  const dispatch = useAtomSet(editActionAtom);
  const values = paramValues(plugin, { [plugin.id]: settings });
  const params = slidersOf(plugin);
  const { groups, group, setGroup } = useParamGroups(plugin);
  const shown = params.filter(([, spec]) => (spec.group ?? "") === group);
  const pictured = pictureControlOf(plugin);
  const hasPictures = pictured?.group === group;
  const isForFaces = plugin.kind === "shape";
  const hasPeople = useAtomValue(hasPeopleAtom);
  const whyNot =
    hasPictures && picture === undefined
      ? t("backdrop.none")
      : isForFaces && !hasPeople
        ? t("people.off")
        : undefined;
  const set = (param: string, value: number) =>
    dispatch({
      ...{ _tag: "adjust", layer: id, module: plugin.id },
      ...{ param, value },
    });

  return (
    <div className="flex flex-col gap-2 max-md:portrait:gap-4">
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
        <PictureControl plugin={plugin} layer={id} picture={picture} />
      )}
      {shown.map(([param, spec]) => (
        <Slider
          key={param}
          label={modules.param(plugin, param)}
          tool={plugin.id}
          param={param}
          whyNot={whyNot}
          min={spec.min}
          max={spec.max}
          step={spec.step}
          value={values[param]!}
          usual={spec.default}
          track={spec.track && trackGradient(spec.track(values))}
          onChange={(value) => set(param, value)}
          onDoubleClick={() => set(param, spec.default)}
        />
      ))}
      {isForFaces && isActive(plugin, { [plugin.id]: settings }) && (
        <FaceStatus />
      )}
      {plugin.hint && <Text type="supporting">{modules.hint(plugin)}</Text>}
    </div>
  );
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
  return { groups, group, setGroup };
}

function GroupChoice({
  plugin,
  groups,
  value,
  onChange,
}: {
  plugin: RenderPlugin;
  groups: readonly string[];
  value: string;
  onChange: (group: string) => void;
}) {
  const t = useWords();
  const modules = useModuleWords();
  if (groups.length < 2) return null;
  return (
    <SegmentedControl
      label={t("step.groups", { module: modules.label(plugin) })}
      size="sm"
      value={value}
      onChange={onChange}
    >
      {groups.map((name) => (
        <SegmentedControlItem
          key={name}
          value={name}
          label={modules.group(name)}
        />
      ))}
    </SegmentedControl>
  );
}
