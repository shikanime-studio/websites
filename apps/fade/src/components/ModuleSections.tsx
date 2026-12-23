import type { RenderPlugin } from "@shikanime-studio/images";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { paramValues } from "@shikanime-studio/images";
import { SlidersHorizontal } from "lucide-react";
import { GlobalLayerId } from "../lib/edits";
import { editActionAtom, selectedLayerAtom } from "../lib/edits-atoms";
import { plugins } from "../lib/plugins";
import { settingActionAtom, settingsAtom } from "../lib/settings";
import { Section } from "./CollapsibleSection";
import { Slider } from "./Slider";

/** The settings of the selected overlay, a section for each plugin. */
export function ModuleSections() {
  return plugins.map((plugin) => (
    <ModuleSection key={plugin.id} plugin={plugin} />
  ));
}

function ModuleSection({ plugin }: { plugin: RenderPlugin }) {
  const layer = useAtomValue(selectedLayerAtom);
  const dispatch = useAtomSet(editActionAtom);
  const { collapsedModules = [] } = useAtomValue(settingsAtom);
  const setSetting = useAtomSet(settingActionAtom);
  const values = paramValues(plugin, layer.modules);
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
        {Object.entries(plugin.params).map(([param, spec]) => {
          const set = (value: number) =>
            dispatch({ _tag: "adjust", module: plugin.id, param, value });
          return (
            <Slider
              key={param}
              label={spec.label}
              min={spec.min}
              max={spec.max}
              step={spec.step}
              value={values[param]!}
              onChange={set}
              onDoubleClick={() => set(spec.default)}
            />
          );
        })}
      </div>
    </Section>
  );
}
