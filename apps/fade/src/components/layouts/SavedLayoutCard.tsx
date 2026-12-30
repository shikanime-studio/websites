import type { SavedChoice } from "../../lib/workspace/layout-atoms";
import { StudioIconButton } from "@shikanime-studio/design";
import { Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { useWords } from "../../i18n/messages";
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
  return (
    <li className="flex flex-col gap-1">
      <LayoutCard {...{ name, grid, isUsed, onChoose }} />
      {mode === "renamed" ? (
        <RenameLayout
          name={name}
          taken={names.filter((other) => other !== name)}
          onClose={() => setMode("shown")}
          onRename={onRename}
        />
      ) : (
        <div className="flex justify-end">
          <StudioIconButton
            icon={<Pencil className="h-4 w-4" />}
            label={t("layout.rename", { name })}
            size="sm"
            variant="ghost"
            onClick={() => setMode("renamed")}
          />
          <StudioIconButton
            icon={<Trash2 className="h-4 w-4" />}
            label={t("layout.delete", { name })}
            size="sm"
            variant="ghost"
            onClick={onDelete}
          />
        </div>
      )}
    </li>
  );
}
