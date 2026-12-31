import type { Preset } from "../../lib/presets/presets";
import { Button } from "@astryxdesign/core/Button";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useAtom, useAtomSet, useAtomValue } from "@effect/atom-react";
import { StudioIconButton } from "@shikanime-studio/design";
import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { useWords } from "../../i18n/messages";
import { lookOf } from "../../lib/edits/edits";
import { editActionAtom, selectedLayerAtom } from "../../lib/edits/edits-atoms";
import { toolIcon } from "../../lib/icons";
import { builtinPresets, presetsAtom } from "../../lib/presets/presets";
import { rowStyles } from "../../lib/row-styles";
import { CollapsibleSection } from "../controls/CollapsibleSection";

/** Presets for the part of the photo that the chosen step has a mask of. */
export function PresetsSection() {
  const t = useWords();
  const layer = useAtomValue(selectedLayerAtom);
  const dispatch = useAtomSet(editActionAtom);
  const [presets, change] = useAtom(presetsAtom);
  const [name, setName] = useState("");

  if (!layer) return null;
  const modules = lookOf(layer.modules);

  const button = (preset: Preset, name: string) => (
    <Button
      xstyle={rowStyles.name}
      label={name}
      size="sm"
      variant="ghost"
      onClick={() =>
        dispatch({
          ...{ _tag: "applyModules", layer: layer.id },
          modules: preset.modules,
        })
      }
    />
  );

  return (
    <CollapsibleSection
      title={t("presets")}
      id="sidebarSectionCollapsedPresets"
      icon={toolIcon("presets")}
    >
      <ul
        aria-label={t("presets")}
        className="m-0 mb-4 flex list-none flex-col gap-1 p-0"
      >
        {builtinPresets.map((preset) => (
          <li key={preset.id} className="flex">
            {button(preset, t(`preset.${preset.id}`))}
          </li>
        ))}
        {presets.map((preset) => (
          <li key={preset.id} className="flex items-center gap-1">
            {button(preset, preset.name)}
            <StudioIconButton
              icon={<Trash2 className="h-4 w-4" />}
              label={t("presets.delete", { name: preset.name })}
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
          change({
            _tag: "save",
            name: name.trim() || t("presets.unnamed"),
            modules,
          });
          setName("");
        }}
      >
        <TextInput
          label={t("presets.new")}
          size="sm"
          width="100%"
          placeholder={t("project.name")}
          value={name}
          onChange={setName}
        />
        <StudioIconButton
          icon={<Plus className="h-4 w-4" />}
          label={t("presets.save")}
          size="sm"
          type="submit"
          variant="secondary"
          isDisabled={Object.keys(modules).length === 0}
        />
      </form>
    </CollapsibleSection>
  );
}
