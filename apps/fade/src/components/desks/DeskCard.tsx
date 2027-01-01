import type { NamedDesk } from "../../hooks/desks/useDesks";
import { SelectableCard } from "@astryxdesign/core/SelectableCard";
import {
  StudioContextMenu,
  StudioEditableText,
  StudioIconButton,
} from "@shikanime-studio/design";
import { AppWindow, Pencil, PictureInPicture2, X } from "lucide-react";
import { useState } from "react";
import { useTilesOf } from "../../hooks/desks/useTilesOf";
import { useWords } from "../../i18n/messages";
import { menuOf } from "../../lib/menu";
import { DeskPhoto } from "./DeskPhoto";
import { DeskPicture } from "./DeskPicture";

interface DeskCardProps extends NamedDesk {
  isCurrent: boolean;
  onChoose: () => void;
  onClose: () => void;
  onMoveOut: () => void;
  onRename: (to: string) => void;
}

/** A workspace as it looks, with a way to rename and to close it. */
export function DeskCard(props: DeskCardProps) {
  const { desk, name, isCurrent, onChoose, onClose } = props;
  const t = useWords();
  const tilesOf = useTilesOf();
  const [isEditing, setIsEditing] = useState(false);
  const rename = () => setIsEditing(true);
  const items = [
    { label: t("desk.go", { name }), icon: AppWindow, run: onChoose },
    { label: t("desk.rename", { name }), icon: Pencil, run: rename },
    {
      ...{ label: t("desk.moveOut", { name }), icon: PictureInPicture2 },
      run: props.onMoveOut,
    },
    { label: t("desk.close", { name }), icon: X, run: onClose },
  ];
  return (
    <li>
      <StudioContextMenu label={t("desk.more", { name })} items={menuOf(items)}>
        <div className="flex flex-col gap-1">
          <SelectableCard
            isSelected={isCurrent}
            label={name}
            padding={2}
            onChange={onChoose}
          >
            <DeskPicture grid={tilesOf(desk)}>
              <DeskPhoto desk={desk} />
            </DeskPicture>
          </SelectableCard>
          <NameBar {...props} {...{ isEditing, setIsEditing }} />
        </div>
      </StudioContextMenu>
    </li>
  );
}

function NameBar({
  name,
  isEditing,
  setIsEditing,
  onClose,
  onMoveOut,
  onRename,
}: DeskCardProps & {
  isEditing: boolean;
  setIsEditing: (isEditing: boolean) => void;
}) {
  const t = useWords();
  return (
    <div className="flex items-center justify-between gap-1">
      <div className="text-primary min-w-0 flex-1 text-sm">
        <StudioEditableText
          isEditing={isEditing}
          label={t("desk.name")}
          value={name}
          onEditingChange={setIsEditing}
          onKeep={onRename}
        />
      </div>
      <StudioIconButton
        icon={<PictureInPicture2 className="h-4 w-4" />}
        label={t("desk.moveOut", { name })}
        size="sm"
        variant="ghost"
        onClick={onMoveOut}
      />
      <StudioIconButton
        icon={<X className="h-4 w-4" />}
        label={t("desk.close", { name })}
        size="sm"
        variant="ghost"
        onClick={onClose}
      />
    </div>
  );
}
