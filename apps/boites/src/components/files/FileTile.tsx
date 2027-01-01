import type { StudioListPlace } from "@shikanime-studio/design/list";
import type { PreviewFile } from "@shikanime-studio/preview";
import type { Doing } from "../../lib/files/doing";
import type { ShownFile } from "../../lib/files/folder";
import { MoreMenu } from "@astryxdesign/core/MoreMenu";
import { useLanguage } from "@shikanime-studio/design/i18n";
import { FileThumbnail } from "@shikanime-studio/preview";
import { FileSize } from "@shikanime-studio/std";
import { useEntryMenu } from "../../hooks/files/useEntryMenu";
import { useFileMenu } from "../../hooks/files/useFileMenu";
import { useWords } from "../../i18n/messages";
import { EntryAttribute } from "../../lib/files/addresses";
import { FileState } from "./FileState";

export interface ShownFileProps {
  file: ShownFile;
  /** What this device has of it. */
  held: File | undefined;
  preview: PreviewFile;
  onDo: (doing: Doing) => void;
  onOpen: () => void;
  place: StudioListPlace;
}

/** One file: its picture, which opens it, and what can be done with it. */
export function FileTile({
  file,
  held,
  preview,
  onDo,
  onOpen,
  place,
}: ShownFileProps) {
  const t = useWords();
  const language = useLanguage();
  const ofFile = useFileMenu(file, held);
  const ofAny = useEntryMenu(file, onDo);
  return (
    <li
      {...place}
      className="border-border bg-body flex min-w-0 flex-col border"
      {...{ [EntryAttribute]: file.there ?? file.id }}
    >
      <button
        aria-label={t("files.preview", { name: file.name })}
        className="bg-surface relative block aspect-square w-full cursor-pointer overflow-hidden"
        onClick={onOpen}
        type="button"
      >
        <FileThumbnail file={preview} />
      </button>
      <div className="flex items-center gap-2 p-2">
        <span className="flex min-w-0 grow flex-col">
          <span className="truncate text-sm">{file.name}</span>
          <span className="text-secondary font-mono text-xs">
            {FileSize.format(file.size, language)}
          </span>
        </span>
        <MoreMenu
          items={[...ofFile, ...ofAny]}
          label={t("files.actions", { name: file.name })}
          size="sm"
          variant="ghost"
        />
      </div>
      <FileState file={file} isHeld={held !== undefined} />
    </li>
  );
}
