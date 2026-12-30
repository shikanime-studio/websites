import type { FileItem } from "../../lib/photos/fs";
import { Plus } from "lucide-react";
import { useWords } from "../../i18n/messages";
import { AsItIs } from "../../lib/presets/preset-picture-atoms";
import { PresetPicture } from "./PresetPicture";

/** The photo as it is now, to save what was done to it as a preset. */
export function SaveTile({
  fileItem,
  onSave,
}: {
  fileItem: FileItem;
  onSave: () => void;
}) {
  const t = useWords();
  return (
    <button
      type="button"
      className="flex h-full w-full min-w-0 cursor-pointer touch-manipulation flex-col gap-1 border-0 bg-transparent p-0 text-left select-none"
      onClick={onSave}
    >
      <span className="border-border-strong relative block min-h-0 w-full flex-1 overflow-hidden border">
        <PresetPicture fileItem={fileItem} id={AsItIs} />
        <span className="bg-surface/70 text-primary absolute inset-0 flex items-center justify-center">
          <Plus aria-hidden className="h-5 w-5" />
        </span>
      </span>
      <span className="text-primary block truncate text-xs leading-4">
        {t("presets.saveThis")}
      </span>
    </button>
  );
}
