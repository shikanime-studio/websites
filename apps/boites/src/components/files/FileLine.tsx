import type { ShownFileProps } from "./FileTile";
import { MoreMenu } from "@astryxdesign/core/MoreMenu";
import { useLanguage } from "@shikanime-studio/design/i18n";
import { FileThumbnail } from "@shikanime-studio/preview";
import { FileSize } from "@shikanime-studio/std";
import { useEntryMenu } from "../../hooks/files/useEntryMenu";
import { useFileMenu } from "../../hooks/files/useFileMenu";
import { useWords } from "../../i18n/messages";
import { EntryAttribute } from "../../lib/files/addresses";
import { FileState } from "./FileState";

/** One file on a line of its own, with when it was last changed. */
export function FileLine({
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
  const changed = new Date(file.modifiedAt).toLocaleDateString(language, {
    dateStyle: "medium",
  });
  return (
    <li
      {...place}
      className="border-border flex min-w-0 items-center gap-2 border-b py-1"
      {...{ [EntryAttribute]: file.there ?? file.id }}
    >
      <button
        aria-label={t("files.preview", { name: file.name })}
        className="hover:bg-surface flex min-w-0 grow cursor-pointer items-center gap-3 text-left"
        onClick={onOpen}
        type="button"
      >
        <span className="bg-surface relative block size-10 shrink-0 overflow-hidden">
          <FileThumbnail file={preview} />
        </span>
        <span className="flex min-w-0 grow flex-col sm:flex-row sm:items-center sm:gap-4">
          <span className="min-w-0 grow truncate text-sm">{file.name}</span>
          <span className="text-secondary shrink-0 font-mono text-xs">
            {`${FileSize.format(file.size, language)} · ${changed}`}
          </span>
        </span>
      </button>
      <FileState file={file} isHeld={held !== undefined} />
      <MoreMenu
        items={[...ofFile, ...ofAny]}
        label={t("files.actions", { name: file.name })}
        size="sm"
        variant="ghost"
      />
    </li>
  );
}
