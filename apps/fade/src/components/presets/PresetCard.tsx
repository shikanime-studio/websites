import type { FileItem } from "../../lib/photos/fs";
import type { ShownPreset } from "../../lib/presets/preset-list";
import { useAtom, useAtomSet } from "@effect/atom-react";
import {
  StudioContextMenu,
  StudioEditableText,
  StudioIconButton,
} from "@shikanime-studio/design";
import { useNavigate } from "@tanstack/react-router";
import { Heart, PencilLine, Share2, Trash2, WandSparkles } from "lucide-react";
import { useState } from "react";
import { usePresetName } from "../../hooks/presets/usePresetName";
import { useWords } from "../../i18n/messages";
import { menuOf } from "../../lib/menu";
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
  const navigate = useNavigate();
  const [isEditing, setIsEditing] = useState(false);
  const { id, isFavorite, source } = preset;
  const isOwn = source === "own";
  const isGiven = given?.id === id;
  const onGive = () => give({ ...preset, name });
  const favorite = {
    label: t(isFavorite ? "presets.unfavor" : "presets.favor", { name }),
    run: () => favor(id),
  };
  const remove = {
    label: t("presets.delete", { name }),
    run: () => change({ _tag: "delete", id }),
  };
  const items = menuOf([
    {
      ...{ label: t("presets.use"), icon: WandSparkles, run: onGive },
      isDisabled: isGiven,
    },
    { ...favorite, icon: Heart },
    {
      ...{ label: t("presets.rename"), icon: PencilLine, isDisabled: !isOwn },
      run: () => setIsEditing(true),
    },
    {
      ...{ label: t("market.share"), icon: Share2, isDisabled: !isOwn },
      run: () => void navigate({ to: "/modules/send", search: { module: id } }),
    },
    { ...remove, icon: Trash2, isDisabled: !isOwn },
  ]);
  return (
    <li className="relative h-32 min-w-0">
      <StudioContextMenu label={t("presets.more", { name })} items={items}>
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
            <div
              className={`text-xs leading-4 ${isGiven ? "text-primary" : "text-secondary"}`}
            >
              <StudioEditableText
                {...{ isEditing }}
                label={t("presets.name")}
                value={name}
                onEditingChange={setIsEditing}
                onKeep={(wanted) => {
                  if (wanted.trim())
                    change({ _tag: "rename", id, name: wanted });
                }}
              />
            </div>
          )}
        </div>
      </StudioContextMenu>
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
        {isOwn && (
          <StudioIconButton
            icon={<Trash2 className="h-4 w-4" />}
            label={remove.label}
            size="sm"
            variant="ghost"
            onClick={remove.run}
          />
        )}
      </div>
    </li>
  );
}
