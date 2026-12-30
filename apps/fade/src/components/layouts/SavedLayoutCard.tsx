import type { SavedChoice } from "../../lib/workspace/layout-atoms";
import {
  StudioContextMenu,
  StudioEditableText,
  StudioIconButton,
} from "@shikanime-studio/design";
import { LayoutPanelLeft, Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { useWords } from "../../i18n/messages";
import { menuOf } from "../../lib/menu";
import { LayoutCard } from "./LayoutCard";
import { RenameLayout } from "./RenameLayout";

/** A layout of the user's own, with a way to rename and to delete it. */
export function SavedLayoutCard({
  layout: { name, grid, isUsed },
  names,
  onChoose,
  onDelete,
  onRename,
}: {
  layout: SavedChoice;
  names: readonly string[];
  onChoose: () => void;
  onDelete: () => void;
  onRename: (to: string) => void;
}) {
  const t = useWords();
  const [mode, setMode] = useState<"shown" | "renamed">("shown");
  const changes = [
    {
      label: t("layout.rename", { name }),
      icon: Pencil,
      run: () => setMode("renamed"),
    },
    { label: t("layout.delete", { name }), icon: Trash2, run: onDelete },
  ];
  return (
    <li>
      <StudioContextMenu
        label={t("layout.more", { name })}
        items={menuOf([
          {
            label: t("layout.use", { name }),
            icon: LayoutPanelLeft,
            run: onChoose,
          },
          ...changes,
        ])}
      >
        <div className="flex flex-col gap-1">
          {/* A press on the name is to change it. */}
          <LayoutCard {...{ name, grid, isUsed, onChoose }} isNamed={false} />
          {mode === "renamed" ? (
            <RenameLayout
              name={name}
              taken={names.filter((other) => other !== name)}
              onClose={() => setMode("shown")}
              onRename={onRename}
            />
          ) : (
            <div className="flex items-center justify-between gap-1">
              <div className="text-primary min-w-0 flex-1 text-sm">
                <StudioEditableText
                  isEditing={false}
                  label={t("layout.name")}
                  value={name}
                  onEditingChange={() => setMode("renamed")}
                  onKeep={onRename}
                />
              </div>
              <div className="flex shrink-0">
                {changes.map(({ label, icon: Icon, run }) => (
                  <StudioIconButton
                    key={label}
                    icon={<Icon className="h-4 w-4" />}
                    label={label}
                    size="sm"
                    variant="ghost"
                    onClick={run}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      </StudioContextMenu>
    </li>
  );
}
