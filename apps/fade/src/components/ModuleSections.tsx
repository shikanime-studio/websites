import type { RenderPlugin } from "@shikanime-studio/images";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@astryxdesign/core/SegmentedControl";
import { Text } from "@astryxdesign/core/Text";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { paramValues } from "@shikanime-studio/images";
import { SlidersHorizontal } from "lucide-react";
import { useState } from "react";
import { GlobalLayerId } from "../lib/edits";
import { activeEditsAtom, editActionAtom, selectedLayerAtom } from "../lib/edits-atoms";
import { plugins } from "../lib/plugins";
import { settingActionAtom, settingsAtom } from "../lib/settings";
import { Section } from "./CollapsibleSection";
import { CurvePlot } from "./CurvePlot";
import { Slider } from "./Slider";

const CurveColors: Readonly<Record<string, string>> = {
  Red: "#ff5c5c",
  Green: "#4ade80",
  Blue: "#60a5fa",
};

/** The settings of the selected overlay, a section for each plugin. */
export function ModuleSections() {
  const isLoading = useAtomValue(activeEditsAtom) === null;
  const isGlobal = useAtomValue(selectedLayerAtom).id === GlobalLayerId;
  return (
    <div role="group" aria-label="Adjustments" aria-busy={isLoading}>
      {plugins
        // Cropping has a section and a frame of its own. A photo has one lens.
        .filter(({ kind }) => kind !== "frame" && (isGlobal || kind !== "lens"))
        .map((plugin) => (
          <ModuleSection key={plugin.id} plugin={plugin} />
        ))}
    </div>
  );
}

function ModuleSection({ plugin }: { plugin: RenderPlugin }) {
  const layer = useAtomValue(selectedLayerAtom);
  const dispatch = useAtomSet(editActionAtom);
  const { collapsedModules = [] } = useAtomValue(settingsAtom);
  const setSetting = useAtomSet(settingActionAtom);
  const values = paramValues(plugin, layer.modules);
  const params = Object.entries(plugin.params);
  const groups = [...new Set(params.map(([, spec]) => spec.group ?? ""))];
  const [group, setGroup] = useState(groups[0]!);
  const shown = params.filter(([, spec]) => (spec.group ?? "") === group);
  const set = (param: string, value: number) =>
    dispatch({ _tag: "adjust", module: plugin.id, param, value });
  const others = collapsedModules.filter((id) => id !== plugin.id);

  return (
    <Section
      title={
        layer.id === GlobalLayerId
          ? plugin.label
          : `${plugin.label}: ${layer.name}`
      }
      icon={SlidersHorizontal}
      className="mt-8"
      isOpen={!collapsedModules.includes(plugin.id)}
      onOpenChange={(isOpen) =>
        setSetting({
          _tag: "set",
          id: "collapsedModules",
          value: isOpen ? others : [...others, plugin.id],
        })
      }
    >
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
            min={spec.min}
            max={spec.max}
            step={spec.step}
            value={values[param]!}
            onChange={(value) => set(param, value)}
            onDoubleClick={() => set(param, spec.default)}
          />
        ))}
        {plugin.hint && (
          <Text type="supporting" className="opacity-60">
            {plugin.hint}
          </Text>
        )}
      </div>
    </Section>
  );
}
