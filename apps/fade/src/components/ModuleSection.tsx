import type { RenderPlugin } from "@shikanime-studio/images";
import type { Layer } from "../lib/edit-graph";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@astryxdesign/core/SegmentedControl";
import { Text } from "@astryxdesign/core/Text";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { paramValues } from "@shikanime-studio/images";
import { SlidersHorizontal } from "lucide-react";
import { use, useState } from "react";
import { AloneContext } from "../lib/alone-context";
import { GlobalLayerId, globalLayerOf } from "../lib/edits";
import {
  editActionAtom,
  selectedLayerAtom,
  stackAtom,
} from "../lib/edits-atoms";
import { settingActionAtom, settingsAtom } from "../lib/settings";
import { soughtAtom } from "../lib/sought-atoms";
import { Section } from "./CollapsibleSection";
import { CurvePlot } from "./CurvePlot";
import { Slider } from "./Slider";

/** The lens is that of the whole photo. All else is for the chosen overlay. */
function useLayerFor({ kind }: RenderPlugin): Layer | null {
  const stack = useAtomValue(stackAtom);
  const selected = useAtomValue(selectedLayerAtom);
  return kind === "lens" ? globalLayerOf(stack) : selected;
}

const CurveColors: Readonly<Record<string, string>> = {
  Red: "#ff5c5c",
  Green: "#4ade80",
  Blue: "#60a5fa",
};

/** The settings of one plugin, on the chosen overlay if it can have them. */
export function ModuleSection({ plugin }: { plugin: RenderPlugin }) {
  const layer = useLayerFor(plugin);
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
        <ModuleControls plugin={plugin} layer={layer} />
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
      icon={SlidersHorizontal}
      isOpen={!collapsedModules.includes(plugin.id)}
      onOpenChange={(isOpen) =>
        setSetting({
          _tag: "set",
          id: "collapsedModules",
          value: isOpen ? others : [...others, plugin.id],
        })
      }
    >
      <ModuleControls plugin={plugin} layer={layer} />
    </Section>
  );
}

function ModuleControls({
  plugin,
  layer,
}: {
  plugin: RenderPlugin;
  layer: Layer;
}) {
  const dispatch = useAtomSet(editActionAtom);
  const values = paramValues(plugin, layer.modules);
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
      ...{ _tag: "adjust", layer: layer.id, module: plugin.id },
      ...{ param, value },
    });

  return (
    <div className="flex flex-col gap-4">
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
      {plugin.id === "curve" && (
        <CurvePlot
          offsets={shown.map(([param]) => values[param]!)}
          limit={shown[0]![1].max}
          color={CurveColors[group] ?? "white"}
          onChange={(index, offset) => set(shown[index]![0], offset)}
        />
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
