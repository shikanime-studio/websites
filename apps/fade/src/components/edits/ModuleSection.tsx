import type { ModuleSettings, RenderPlugin } from "@shikanime-studio/images";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@astryxdesign/core/SegmentedControl";
import { Text } from "@astryxdesign/core/Text";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { paramValues, pictureControlOf } from "@shikanime-studio/images";
import { use, useState } from "react";
import { useEditWords } from "../../i18n/edit-words";
import { useWords } from "../../i18n/messages";
import { useModuleWords } from "../../i18n/module-words";
import { AloneContext } from "../../lib/alone-context";
import { GlobalLayerId } from "../../lib/edits/edits";
import { editActionAtom, moduleLayerAtom } from "../../lib/edits/edits-atoms";
import { toolIcon } from "../../lib/icons";
import { settingActionAtom, settingsAtom } from "../../lib/settings";
import { soughtAtom } from "../../lib/workspace/sought-atoms";
import { PictureControl } from "../backdrops/PictureControl";
import { Section } from "../CollapsibleSection";
import { Slider } from "../Slider";
import { ModuleControl } from "./ModuleControl";

type ModuleParams = ModuleSettings[string];

/** The settings of one plugin, on the chosen overlay if it can have them. */
export function ModuleSection({ plugin }: { plugin: RenderPlugin }) {
  const t = useWords();
  const modules = useModuleWords();
  const { step } = useEditWords();
  const layer = useAtomValue(moduleLayerAtom(plugin.id));
  const { collapsedModules = [] } = useAtomValue(settingsAtom);
  const setSetting = useAtomSet(settingActionAtom);
  const isAlone = use(AloneContext);
  if (!layer) return null;
  const others = collapsedModules.filter((id) => id !== plugin.id);

  if (isAlone) {
    return (
      <>
        {layer.id !== GlobalLayerId && (
          <Text type="supporting">
            {t("step.onlyOn", { name: step(layer.name) })}
          </Text>
        )}
        <ModuleControls plugin={plugin} {...layer} />
      </>
    );
  }
  return (
    <Section
      title={
        layer.id === GlobalLayerId
          ? modules.label(plugin)
          : t("step.module", {
              module: modules.label(plugin),
              name: step(layer.name),
            })
      }
      icon={toolIcon(plugin.id)}
      isOpen={!collapsedModules.includes(plugin.id)}
      onOpenChange={(isOpen) =>
        setSetting({
          _tag: "set",
          id: "collapsedModules",
          value: isOpen ? others : [...others, plugin.id],
        })
      }
    >
      <ModuleControls plugin={plugin} {...layer} />
    </Section>
  );
}

function ModuleControls({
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
  const params = Object.entries(plugin.params);
  const groups = [...new Set(params.map(([, spec]) => spec.group ?? ""))];
  const [group, setGroup] = useState(groups[0]!);
  const sought = useAtomValue(soughtAtom);
  const soughtSpec =
    sought?.tool === plugin.id ? plugin.params[sought.param ?? ""] : undefined;
  const soughtGroup = soughtSpec && (soughtSpec.group ?? "");
  if (soughtGroup !== undefined && soughtGroup !== group) setGroup(soughtGroup);
  const shown = params.filter(([, spec]) => (spec.group ?? "") === group);
  const pictured = pictureControlOf(plugin);
  const hasPictures = pictured?.group === group;
  const whyNot =
    hasPictures && picture === undefined ? t("backdrop.none") : undefined;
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
      {groups.length > 1 && (
        <SegmentedControl
          label={t("step.groups", { module: modules.label(plugin) })}
          size="sm"
          value={group}
          onChange={setGroup}
        >
          {groups.map((name) => (
            <SegmentedControlItem
              key={name}
              value={name}
              label={modules.group(name)}
            />
          ))}
        </SegmentedControl>
      )}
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
          onChange={(value) => set(param, value)}
          onDoubleClick={() => set(param, spec.default)}
        />
      ))}
      {plugin.hint && <Text type="supporting">{modules.hint(plugin)}</Text>}
    </div>
  );
}
