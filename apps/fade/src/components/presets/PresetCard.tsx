import type { StudioListPlace } from "@shikanime-studio/design/list";
import type { FileItem } from "../../lib/photos/fs";
import type { ShownPreset } from "../../lib/presets/preset-list";
import { useAtomSet } from "@effect/atom-react";
import {
  StudioContextMenu,
  StudioEditableText,
  StudioIconButton,
} from "@shikanime-studio/design";
import { Heart, Trash2 } from "lucide-react";
import { useState } from "react";
import { usePresetActions } from "../../hooks/presets/usePresetActions";
import { usePresetName } from "../../hooks/presets/usePresetName";
import { useWords } from "../../i18n/messages";
import { menuOf } from "../../lib/menu";
import { presetsAtom } from "../../lib/presets/presets";
import { PresetTile } from "./PresetTile";

interface PresetCardProps {
  fileItem: FileItem;
  preset: ShownPreset;
  place: StudioListPlace;
}

/** A preset among all, with what can be done with it. */
export function PresetCard({ fileItem, preset, place }: PresetCardProps) {
  const t = useWords();
  const name = usePresetName()(preset);
  const [isEditing, setIsEditing] = useState(false);
  const actions = usePresetActions(preset, () => setIsEditing(true));
  const { id, source } = preset;
  const { isDisabled: isGiven, run: onGive } = actions.use;
  const isOwn = source === "own";
  return (
    <li {...place} className="relative h-32 min-w-0">
      <StudioContextMenu
        label={t("presets.more", { name })}
        items={menuOf(Object.values(actions))}
      >
        <div className="flex h-32 flex-col gap-1">
          <div className="min-h-0 flex-1">
            <PresetTile
              {...{ fileItem, id, name, isGiven, onGive }}
              look={preset}
              // A press on the name of one's own is to change it.
              isNamed={!isOwn}
            />
          </div>
          {isOwn && (
            <OwnName
              {...{ id, name, isGiven, isEditing }}
              onEditingChange={setIsEditing}
            />
          )}
        </div>
      </StudioContextMenu>
      <CornerKeys actions={actions} preset={preset} />
    </li>
  );
}

function OwnName({
  id,
  name,
  isGiven,
  isEditing,
  onEditingChange,
}: {
  id: string;
  name: string;
  isGiven: boolean;
  isEditing: boolean;
  onEditingChange: (isEditing: boolean) => void;
}) {
  const t = useWords();
  const change = useAtomSet(presetsAtom);
  return (
    <div
      className={`text-xs leading-4 ${isGiven ? "text-primary" : "text-secondary"}`}
    >
      <StudioEditableText
        {...{ isEditing, onEditingChange }}
        label={t("presets.name")}
        value={name}
        onKeep={(wanted) => {
          if (wanted.trim()) change({ _tag: "rename", id, name: wanted });
        }}
      />
    </div>
  );
}

function CornerKeys({
  actions: { favorite, remove },
  preset: { isFavorite, source },
}: Pick<PresetCardProps, "preset"> & {
  actions: ReturnType<typeof usePresetActions>;
}) {
  return (
    <div className="bg-surface/70 absolute top-0.5 right-0.5 flex">
      <StudioIconButton
        icon={
          <Heart className={`h-4 w-4 ${isFavorite ? "fill-current" : ""}`} />
        }
        label={favorite.label}
        size="sm"
        variant="ghost"
        onClick={favorite.run}
      />
      {source === "own" && (
        <StudioIconButton
          icon={<Trash2 className="h-4 w-4" />}
          label={remove.label}
          size="sm"
          variant="ghost"
          onClick={remove.run}
        />
      )}
    </div>
  );
}
