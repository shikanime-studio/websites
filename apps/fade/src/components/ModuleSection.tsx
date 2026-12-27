import type { ModuleSettings, RenderPlugin } from "@shikanime-studio/images";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@astryxdesign/core/SegmentedControl";
import { Text } from "@astryxdesign/core/Text";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { paramValues } from "@shikanime-studio/images";
import { use, useState } from "react";
import { AloneContext } from "../lib/alone-context";
import { GlobalLayerId } from "../lib/edits";
import { editActionAtom, moduleLayerAtom } from "../lib/edits-atoms";
import { settingActionAtom, settingsAtom } from "../lib/settings";
import { soughtAtom } from "../lib/sought-atoms";
import { Section } from "./CollapsibleSection";
import { toolIcon } from "./icons";
import { ModuleControl } from "./ModuleControl";
import { Slider } from "./Slider";

type ModuleParams = ModuleSettings[string];

/** The settings of one plugin, on the chosen overlay if it can have them. */
export function ModuleSection({ plugin }: { plugin: RenderPlugin }) {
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
          <Text type="supporting">{`Only on ${layer.name}`}</Text>
        )}
        <ModuleControls plugin={plugin} {...layer} />
      </>
    );
  }
  return (
    <Section
      title={
        layer.id === GlobalLayerId
          ? plugin.label
          : `${plugin.label}: ${layer.name}`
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
}: {
  plugin: RenderPlugin;
  /** The overlay that it changes. */
  id: string;
  settings: ModuleParams;
}) {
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
  const set = (param: string, value: number) =>
    dispatch({
      ...{ _tag: "adjust", layer: id, module: plugin.id },
      ...{ param, value },
    });

  return (
    <div className="flex flex-col gap-4">
      <ModuleControl
        plugin={plugin}
        values={values}
        group={group}
        onGroup={setGroup}
        onChange={set}
      />
      {groups.length > 1 && (
        <SegmentedControl
          label={`${plugin.label} group`}
          size="sm"
          value={group}
          onChange={setGroup}
        >
          {groups.map((name) => (
            <SegmentedControlItem key={name} value={name} label={name} />
          ))}
        </SegmentedControl>
      )}
      {shown.map(([param, spec]) => (
        <Slider
          key={param}
          label={spec.label}
          tool={plugin.id}
          param={param}
          min={spec.min}
          max={spec.max}
          step={spec.step}
          value={values[param]!}
          onChange={(value) => set(param, value)}
          onDoubleClick={() => set(param, spec.default)}
        />
      ))}
      {plugin.hint && (
        <Text type="supporting">
          {plugin.hint}
        </Text>
      )}
    </div>
  );
}
