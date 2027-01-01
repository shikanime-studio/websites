import type { NamedDesk } from "../../hooks/desks/useDesks";
import {
  StudioContextMenu,
  StudioEditableText,
  StudioIconButton,
} from "@shikanime-studio/design";
import { AppWindow, Pencil, PictureInPicture2, X } from "lucide-react";
import { useState } from "react";
import { useWords } from "../../i18n/messages";
import { menuOf } from "../../lib/menu";
import { DeskView } from "./DeskView";

interface DeskCardProps extends NamedDesk {
  isCurrent: boolean;
  onChoose: () => void;
  onClose: () => void;
  onMoveOut: () => void;
  onRename: (to: string) => void;
}

/** A workspace as it looks, with its name and what is done there under it. */
export function DeskCard(props: DeskCardProps) {
  const { desk, name, title, note, isCurrent, onChoose, onClose } = props;
  const t = useWords();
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
        <div className="group relative flex flex-col gap-2">
          <div className="relative">
            <DeskView desk={desk} />
            {/* Over the page in there, which has buttons of its own. */}
            <button
              type="button"
              aria-current={isCurrent}
              aria-label={name}
              className="border-border hover:border-primary aria-current:border-accent-bg absolute inset-0 cursor-pointer border-2 bg-transparent p-0"
              onClick={onChoose}
            />
          </div>
          <Keys {...props} />
          <div className="flex items-baseline justify-between gap-4">
            <div className="text-primary min-w-0 flex-1 font-mono uppercase">
              <StudioEditableText
                isEditing={isEditing}
                label={t("desk.name")}
                value={title}
                onEditingChange={setIsEditing}
                onKeep={props.onRename}
              />
            </div>
            <span className="text-secondary shrink-0">{note}</span>
          </div>
        </div>
      </StudioContextMenu>
    </li>
  );
}

/** Over its corner, once one is at it. A finger has them all the time. */
function Keys({ name, onClose, onMoveOut }: DeskCardProps) {
  const t = useWords();
  return (
    <div className="bg-surface absolute top-2 right-2 flex opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100">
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
