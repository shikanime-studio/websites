import type { PreviewFile } from "../../file-source";
import { useLocale } from "@astryxdesign/core/i18n";
import { IconButton } from "@astryxdesign/core/IconButton";
import { StudioLongList } from "@shikanime-studio/design/list";
import { FileSize } from "@shikanime-studio/std";
import * as stylex from "@stylexjs/stylex";
import { X } from "lucide-react";
import { usePreviewWords } from "../../words";
import { FileThumbnail } from "../files/FileThumbnail";

const styles = stylex.create({
  // Dark in both modes, since it sits on the picture.
  button: { backgroundColor: "rgb(0 0 0 / 50%)" },
});

/** What is written on a picture: the name of the file, and its size. */
const captionOf = ({ name, size }: PreviewFile, locale: string) =>
  `${name} · ${FileSize.format(size, locale)}`;

interface PreviewGalleryProps {
  files: readonly PreviewFile[];
  /** Wire it to the state of a `PreviewLightbox` over the same files. */
  onOpen: (index: number) => void;
  columns?: number;
  /** Puts a button on each file that asks to leave it out. */
  onRemove?: ((index: number) => void) | undefined;
}

/** A grid of small pictures of files. A click asks to open one. */
export function PreviewGallery({
  files,
  onOpen,
  columns = 4,
  onRemove,
}: PreviewGalleryProps) {
  const words = usePreviewWords();
  const locale = useLocale();
  return (
    <StudioLongList
      aria-label={words.files}
      className="m-0 grid w-full list-none gap-2 p-0"
      items={files}
      // The same file may be there twice, so its place tells them apart.
      keyOf={(_, index) => `${index}`}
      style={{
        gridTemplateColumns: `repeat(${String(columns)}, minmax(0, 1fr))`,
      }}
    >
      {(file, place, index) => (
        <li {...place} className="relative">
          <button
            aria-label={words.previewOf(captionOf(file, locale))}
            className="bg-surface relative block aspect-square w-full cursor-pointer overflow-hidden"
            onClick={() => onOpen(index)}
            type="button"
          >
            <FileThumbnail file={file} />
            <span className="absolute inset-x-0 bottom-0 truncate bg-black/60 px-1.5 py-1 text-left text-xs text-white">
              {captionOf(file, locale)}
            </span>
          </button>
          {onRemove ? (
            <div className="absolute top-1 right-1">
              <IconButton
                icon={<X className="text-on-dark h-4 w-4" />}
                label={words.removeOf(file.name)}
                onClick={() => onRemove(index)}
                size="sm"
                tooltip={words.remove}
                variant="ghost"
                xstyle={styles.button}
              />
            </div>
          ) : null}
        </li>
      )}
    </StudioLongList>
  );
}
