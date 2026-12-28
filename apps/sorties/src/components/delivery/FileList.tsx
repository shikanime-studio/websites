import type { FileEntry } from "@shikanime-studio/vfs";
import { useLocale } from "@astryxdesign/core/i18n";
import { formatBytes } from "@shikanime-studio/preview/format-bytes";
import { useWords } from "../../i18n/messages";

/** The names of files, and their sizes. */
export function FileList({ files }: { files: readonly FileEntry[] }) {
  const t = useWords();
  const lang = useLocale();
  return (
    <ul
      aria-label={t("folder.files")}
      className="flex max-h-96 flex-col overflow-y-auto"
    >
      {files.map(({ id, name, size }) => (
        <li
          className="border-border flex items-center justify-between gap-3 border-b py-3"
          key={id}
        >
          <span className="min-w-0 truncate text-sm">{name}</span>
          <span className="text-secondary shrink-0 font-mono text-xs">
            {formatBytes(size, lang)}
          </span>
        </li>
      ))}
    </ul>
  );
}
