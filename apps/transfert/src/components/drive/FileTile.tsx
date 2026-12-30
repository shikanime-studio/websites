import type { PreviewFile } from "@shikanime-studio/preview";
import type { Entry } from "@shikanime-studio/vfs";
import type { ShownFile } from "../../lib/drive/drive-atoms";
import { CheckboxInput } from "@astryxdesign/core/CheckboxInput";
import { useLanguage } from "@shikanime-studio/design/i18n";
import { FileThumbnail } from "@shikanime-studio/preview";
import { FileSize } from "@shikanime-studio/std";
import { useFileMenu } from "../../hooks/drive/useFileMenu";
import { useWords } from "../../i18n/messages";
import { EntryMenu } from "./EntryMenu";
import { FileState } from "./FileState";

/** One file: its picture, which opens it, and what can be done with it. */
export function FileTile({
  file,
  held,
  preview,
  isChosen,
  onChoose,
  onOpen,
  onRemove,
}: {
  file: ShownFile;
  /** What this device has of it. */
  held: File | undefined;
  preview: PreviewFile;
  isChosen: boolean;
  onChoose: (isChosen: boolean) => void;
  onOpen: () => void;
  onRemove: (entry: Entry) => void;
}) {
  const t = useWords();
  const language = useLanguage();
  const items = useFileMenu(file, held);
  return (
    <li className="border-border bg-body flex min-w-0 flex-col border">
      <button
        aria-label={t("drive.preview", { name: file.name })}
        className="bg-surface relative block aspect-square w-full cursor-pointer overflow-hidden"
        onClick={onOpen}
        type="button"
      >
        <FileThumbnail file={preview} />
      </button>
      <div className="flex items-center gap-2 p-2">
        <CheckboxInput
          isLabelHidden
          label={t("drive.choose", { name: file.name })}
          onChange={onChoose}
          value={isChosen}
        />
        <span className="flex min-w-0 grow flex-col">
          <span className="truncate text-sm">{file.name}</span>
          <span className="text-secondary font-mono text-xs">
            {FileSize.format(file.size, language)}
          </span>
        </span>
        <EntryMenu entry={file} items={items} onRemove={onRemove} />
      </div>
      <FileState file={file} isHeld={held !== undefined} />
    </li>
  );
}
