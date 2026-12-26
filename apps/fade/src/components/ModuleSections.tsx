import type { RenderPlugin } from "@shikanime-studio/images";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@astryxdesign/core/SegmentedControl";
import { Text } from "@astryxdesign/core/Text";
import { ToggleButton } from "@astryxdesign/core/ToggleButton";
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

/** The plugins that the selected overlay has settings for. */
function useModules() {
  const isGlobal = useAtomValue(selectedLayerAtom).id === GlobalLayerId;
  // Cropping has a section and a frame of its own. A photo has one lens.
  return plugins.filter(
    ({ kind }) => kind !== "frame" && (isGlobal || kind !== "lens"),
  );
}

/** The settings of the selected overlay, a section for each plugin. */
export function ModuleSections() {
  const isLoading = useAtomValue(activeEditsAtom) === null;
  return (
    <div role="group" aria-label="Adjustments" aria-busy={isLoading}>
      {useModules().map((plugin) => (
        <ModuleSection key={plugin.id} plugin={plugin} />
      ))}
    </div>
  );
}

/** The same settings where there is little room: those of one plugin. */
export function ModuleTabs() {
  const isLoading = useAtomValue(activeEditsAtom) === null;
  const layer = useAtomValue(selectedLayerAtom);
  const modules = useModules();
  const [id, setId] = useState("light");
  const plugin = modules.find((module) => module.id === id) ?? modules[0]!;

  return (
    <div
      role="group"
      aria-label="Adjustments"
      aria-busy={isLoading}
      className="flex flex-col gap-4"
    >
      <div className="bg-surface sticky -top-4 z-10 -mx-4 -mt-4 flex gap-1 overflow-x-auto overscroll-contain px-4 py-2 [scrollbar-width:none]">
        {modules.map((module) => (
          <div key={module.id} className="shrink-0">
            <ToggleButton
              isPressed={module.id === plugin.id}
              label={module.label}
              onPressedChange={() => setId(module.id)}
              size="sm"
            />
          </div>
        ))}
      </div>
      {layer.id !== GlobalLayerId && (
        <Text type="supporting">{`Only on ${layer.name}`}</Text>
      )}
      <ModuleControls key={plugin.id} plugin={plugin} />
    </div>
  );
}

function ModuleSection({ plugin }: { plugin: RenderPlugin }) {
  const layer = useAtomValue(selectedLayerAtom);
  const { collapsedModules = [] } = useAtomValue(settingsAtom);
  const setSetting = useAtomSet(settingActionAtom);
  const others = collapsedModules.filter((id) => id !== plugin.id);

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
      <ModuleControls plugin={plugin} />
    </Section>
  );
}

function ModuleControls({ plugin }: { plugin: RenderPlugin }) {
  const layer = useAtomValue(selectedLayerAtom);
  const dispatch = useAtomSet(editActionAtom);
  const values = paramValues(plugin, layer.modules);
  const params = Object.entries(plugin.params);
  const groups = [...new Set(params.map(([, spec]) => spec.group ?? ""))];
  const [group, setGroup] = useState(groups[0]!);
  const shown = params.filter(([, spec]) => (spec.group ?? "") === group);
  const set = (param: string, value: number) =>
    dispatch({ _tag: "adjust", module: plugin.id, param, value });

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
