import type { Picked } from "../../lib/projects/project-atoms";
import { List, ListItem } from "@astryxdesign/core/List";
import { StudioIconButton } from "@shikanime-studio/design";
import { X } from "lucide-react";
import { useWords } from "../../i18n/messages";

interface PickedListProps {
  picked: readonly Picked[];
  isDisabled: boolean;
  onLeaveOut: (id: Picked["id"]) => void;
}

/** The photos that a project will have, to leave some out again. */
export function PickedList({
  picked,
  isDisabled,
  onLeaveOut,
}: PickedListProps) {
  const t = useWords();
  if (picked.length === 0) return null;
  return (
    <List>
      {picked.map(({ id, name, count, from }) => (
        <ListItem
          key={id}
          label={name}
          description={from ? t("camera.later") : t("photos.count", { count })}
          endContent={
            <StudioIconButton
              icon={<X className="h-4 w-4" />}
              isDisabled={isDisabled}
              label={t("project.leaveOut", { name })}
              onClick={() => onLeaveOut(id)}
              size="sm"
              variant="ghost"
            />
          }
        />
      ))}
    </List>
  );
}
