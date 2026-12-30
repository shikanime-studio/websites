import type { FileItem } from "../../lib/photos/fs";
import type { ShownPreset } from "../../lib/presets/preset-list";
import { useAtom, useAtomSet } from "@effect/atom-react";
import { StudioIconButton } from "@shikanime-studio/design";
import { Heart, Trash2 } from "lucide-react";
import { usePresetName } from "../../hooks/presets/usePresetName";
import { useWords } from "../../i18n/messages";
import {
  favorPresetAtom,
  givePresetAtom,
} from "../../lib/presets/preset-atoms";
import { presetsAtom } from "../../lib/presets/presets";
import { PresetTile } from "./PresetTile";

/** A preset among all, with what can be done with it. */
export function PresetCard({
  fileItem,
  preset,
}: {
  fileItem: FileItem;
  preset: ShownPreset;
}) {
  const t = useWords();
  const name = usePresetName()(preset);
  const [given, give] = useAtom(givePresetAtom);
  const favor = useAtomSet(favorPresetAtom);
  const change = useAtomSet(presetsAtom);
  const { id, isFavorite, source } = preset;
  return (
    <li className="relative h-32 min-w-0">
      <PresetTile
        fileItem={fileItem}
        id={id}
        name={name}
        look={preset}
        isGiven={given?.id === id}
        onGive={() => give({ ...preset, name })}
      />
      <div className="bg-surface/70 absolute top-0.5 right-0.5 flex">
        <StudioIconButton
          icon={
            <Heart className={`h-4 w-4 ${isFavorite ? "fill-current" : ""}`} />
          }
          label={t(isFavorite ? "presets.unfavor" : "presets.favor", { name })}
          size="sm"
          variant="ghost"
          onClick={() => favor(id)}
        />
        {source === "own" && (
          <StudioIconButton
            icon={<Trash2 className="h-4 w-4" />}
            label={t("presets.delete", { name })}
            size="sm"
            variant="ghost"
            onClick={() => change({ _tag: "delete", id })}
          />
        )}
      </div>
    </li>
  );
}
