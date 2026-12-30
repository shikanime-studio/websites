import type { PreviewFile } from "../../file-source";
import { useLocale } from "@astryxdesign/core/i18n";
import { FileSize } from "@shikanime-studio/std";
import { usePreviewWords } from "../../words";
import { FileThumbnail } from "../files/FileThumbnail";

interface PreviewGalleryProps {
  files: readonly PreviewFile[];
  /** Wire it to the state of a `PreviewLightbox` over the same files. */
  onOpen: (index: number) => void;
  columns?: number;
}

/** A grid of small pictures of files. A click asks to open one. */
export function PreviewGallery({
  files,
  onOpen,
  columns = 4,
}: PreviewGalleryProps) {
  const words = usePreviewWords();
  const locale = useLocale();
  return (
    <ul
      aria-label={words.files}
      className="m-0 grid w-full list-none gap-2 p-0"
      style={{
        gridTemplateColumns: `repeat(${String(columns)}, minmax(0, 1fr))`,
      }}
    >
      {files.map((file, index) => (
        // The same file may be there twice, so its place tells them apart.
        // eslint-disable-next-line react/no-array-index-key
        <li key={index}>
          <button
            aria-label={words.previewOf(file.name)}
            className="bg-surface relative block aspect-square w-full cursor-pointer overflow-hidden"
            onClick={() => onOpen(index)}
            type="button"
          >
            <FileThumbnail file={file} />
            <span className="absolute inset-x-0 bottom-0 truncate bg-black/50 px-1.5 py-1 text-left text-xs text-white">
              {`${file.name} · ${FileSize.format(file.size, locale)}`}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
