import { Selector } from "@astryxdesign/core/Selector";
import { useAtomValue } from "@effect/atom-react";
import { usePresetName } from "../../hooks/presets/usePresetName";
import { useWords } from "../../i18n/messages";
import { presetListAtom } from "../../lib/presets/preset-atoms";

/** No preset has this for an id. */
const None = "";

/** Which preset all photos get, if any. */
export function PresetSelector({
  value,
  isDisabled,
  onChange,
}: {
  value: string | null;
  isDisabled: boolean;
  onChange: (preset: string | null) => void;
}) {
  const t = useWords();
  const nameOf = usePresetName();
  const presets = useAtomValue(presetListAtom);
  return (
    <Selector
      label={t("finish.preset")}
      size="sm"
      isDisabled={isDisabled}
      options={[
        { value: None, label: t("finish.noPreset") },
        ...presets.map((preset) => ({
          value: preset.id,
          label: nameOf(preset),
        })),
      ]}
      value={value ?? None}
      onChange={(next) => onChange(next === None ? null : next)}
    />
  );
}
