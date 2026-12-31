import type { FileItem } from "../../lib/photos/fs";
import { useAtom } from "@effect/atom-react";
import { useWords } from "../../i18n/messages";
import { givePresetAtom } from "../../lib/presets/preset-atoms";
import { NoPreset } from "../../lib/presets/preset-picture-atoms";
import { PresetTile } from "./PresetTile";

/** The photo without a preset, to go back to. */
export function NoPresetTile({ fileItem }: { fileItem: FileItem }) {
  const t = useWords();
  const [given, give] = useAtom(givePresetAtom);
  return (
    <PresetTile
      fileItem={fileItem}
      id={NoPreset}
      name={t("presets.none")}
      look="none"
      isGiven={given === null}
      onGive={() => give(null)}
    />
  );
}
