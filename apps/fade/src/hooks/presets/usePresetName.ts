import type { ShownPreset } from "../../lib/presets/preset-list";
import { isMessageKey, useWords } from "../../i18n/messages";

/** What a preset is called. Those of Fade have a name in each language. */
export function usePresetName() {
  const t = useWords();
  return ({ id, name }: Pick<ShownPreset, "id" | "name">): string => {
    const key = `preset.${id}`;
    return isMessageKey(key) ? t(key) : name;
  };
}
