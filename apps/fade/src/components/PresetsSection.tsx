import type { Preset } from "../lib/presets";
import { Button } from "@astryxdesign/core/Button";
import { IconButton } from "@astryxdesign/core/IconButton";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useAtom, useAtomSet, useAtomValue } from "@effect/atom-react";
import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { lookOf } from "../lib/edits";
import { editActionAtom, selectedLayerAtom } from "../lib/edits-atoms";
import { builtinPresets, presetsAtom } from "../lib/presets";
import { CollapsibleSection } from "./CollapsibleSection";
import { toolIcon } from "./icons";
import { rowStyles } from "./row-styles";

/** Looks to put on the selected overlay, in place of its settings. */
export function PresetsSection() {
  const layer = useAtomValue(selectedLayerAtom);
  const dispatch = useAtomSet(editActionAtom);
  const [presets, change] = useAtom(presetsAtom);
  const [name, setName] = useState("");

  if (!layer) return null;
  const modules = lookOf(layer.modules);

  const button = (preset: Preset) => (
    <Button
      xstyle={rowStyles.name}
      label={preset.name}
      size="sm"
      variant="ghost"
      onClick={() =>
        dispatch({ _tag: "applyModules", modules: preset.modules })
      }
    />
  );

  return (
    <CollapsibleSection
      title="Presets"
      id="sidebarSectionCollapsedPresets"
      icon={toolIcon("presets")}
    >
      <ul
        aria-label="Presets"
        className="m-0 mb-4 flex list-none flex-col gap-1 p-0"
      >
        {builtinPresets.map((preset) => (
          <li key={preset.id} className="flex">
            {button(preset)}
          </li>
        ))}
        {presets.map((preset) => (
          <li key={preset.id} className="flex items-center gap-1">
            {button(preset)}
            <IconButton
              icon={<Trash2 className="h-4 w-4" />}
              label={`Delete preset ${preset.name}`}
              size="sm"
              variant="ghost"
              onClick={() => change({ _tag: "delete", id: preset.id })}
            />
          </li>
        ))}
      </ul>
      <form
        className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          change({ _tag: "save", name, modules });
          setName("");
        }}
      >
        <TextInput
          label="New preset"
          size="sm"
          width="100%"
          placeholder="Name"
          value={name}
          onChange={setName}
        />
        <IconButton
          icon={<Plus className="h-4 w-4" />}
          label="Save as preset"
          size="sm"
          type="submit"
          variant="secondary"
          isDisabled={Object.keys(modules).length === 0}
        />
      </form>
    </CollapsibleSection>
  );
}
