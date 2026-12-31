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
  if (!layer) return null;
  return (
    <CollapsibleSection
      title={t("presets")}
      id="sidebarSectionCollapsedPresets"
      icon={toolIcon("presets")}
    >
      <PresetRows layer={layer.id} />
      <SavePreset modules={lookOf(layer.modules)} />
    </CollapsibleSection>
  );
}

function PresetRows({ layer }: { layer: string }) {
  const t = useWords();
  const [presets, change] = useAtom(presetsAtom);
  return (
    <ul
      aria-label={t("presets")}
      className="m-0 mb-4 flex list-none flex-col gap-1 p-0"
    >
      {builtinPresets.map((preset) => (
        <li key={preset.id} className="flex">
          <ApplyKey
            label={t(`preset.${preset.id}`)}
            layer={layer}
            modules={preset.modules}
          />
        </li>
      ))}
      {presets.map(({ id, name, modules }) => (
        <li key={id} className="flex items-center gap-1">
          <ApplyKey label={name} layer={layer} modules={modules} />
          <StudioIconButton
            icon={<Trash2 className="h-4 w-4" />}
            label={t("presets.delete", { name })}
            size="sm"
            variant="ghost"
            onClick={() => change({ _tag: "delete", id })}
          />
        </li>
      ))}
    </ul>
  );
}

function ApplyKey({
  label,
  layer,
  modules,
}: Pick<Preset, "modules"> & { label: string; layer: string }) {
  const dispatch = useAtomSet(editActionAtom);
  return (
    <Button
      xstyle={rowStyles.name}
      label={label}
      size="sm"
      variant="ghost"
      onClick={() => dispatch({ _tag: "applyModules", layer, modules })}
    />
  );
}

function SavePreset({ modules }: Pick<Preset, "modules">) {
  const t = useWords();
  const change = useAtomSet(presetsAtom);
  const [text, setText] = useState("");
  return (
    <form
      className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        const name = text.trim() || t("presets.unnamed");
        change({ _tag: "save", name, modules });
        setText("");
      }}
    >
      <TextInput
        label={t("presets.new")}
        size="sm"
        width="100%"
        placeholder={t("project.name")}
        value={text}
        onChange={setText}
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
  );
}
