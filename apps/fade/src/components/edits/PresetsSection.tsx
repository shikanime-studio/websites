import type { Preset } from "../../lib/edits/presets";
import { Button } from "@astryxdesign/core/Button";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useAtom, useAtomSet, useAtomValue } from "@effect/atom-react";
import { StudioIconButton } from "@shikanime-studio/design";
import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { useWords } from "../../i18n/messages";
import { isMasked } from "../../lib/edits/edit-graph";
import { lookOf } from "../../lib/edits/edits";
import {
  editActionAtom,
  selectedLayerAtom,
  stackAtom,
} from "../../lib/edits/edits-atoms";
import { builtinPresets, presetsAtom } from "../../lib/edits/presets";
import { lookOfPhoto, tryingLook } from "../../lib/edits/transactions";
import { toolIcon } from "../../lib/icons";
import { rowStyles } from "../../lib/row-styles";
import { CollapsibleSection } from "../controls/CollapsibleSection";

/** Looks for the whole photo, as a step, or for the part of a masked one. */
export function PresetsSection() {
  const t = useWords();
  const layer = useAtomValue(selectedLayerAtom);
  const graph = useAtomValue(stackAtom);
  const dispatch = useAtomSet(editActionAtom);
  const [presets, change] = useAtom(presetsAtom);
  const [name, setName] = useState("");

  if (!layer) return null;
  const modules = isMasked(layer) ? lookOf(layer.modules) : lookOfPhoto(graph);
  const looks = [...builtinPresets, ...presets];

  const button = (preset: Preset, name: string) => (
    <Button
      xstyle={rowStyles.name}
      label={name}
      size="sm"
      variant="ghost"
      onClick={() => {
        const { name, modules } = preset;
        const tried = tryingLook(layer, looks);
        if (tried) {
          // One look after the other, to see which is best.
          dispatch({ _tag: "applyModules", layer: layer.id, modules });
          dispatch({ _tag: "rename", id: layer.id, name });
        } else dispatch({ _tag: "applyModules", modules, name });
      }}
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
