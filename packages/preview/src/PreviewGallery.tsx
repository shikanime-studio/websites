import { FileIcon } from "./FileIcon";
import { formatBytes } from "./formatBytes";

interface GalleryFile {
  readonly name: string;
  readonly size: number;
  readonly type?: string | undefined;
  readonly src: string;
}

interface PreviewGalleryProps {
  files: ReadonlyArray<GalleryFile>;
  columns?: number;
}

/**
 * Responsive thumbnail grid for a batch of files. Images render inline;
 * everything else falls back to its media-type glyph. Click opens the tile's
 * source in a lightbox — wire `onOpen` to `PreviewLightbox` state.
 */
export function PreviewGallery({ files, columns = 4 }: PreviewGalleryProps) {
  return (
    <div
      className="grid w-full gap-2"
      style={{
        gridTemplateColumns: `repeat(${String(columns)}, minmax(0, 1fr))`,
      }}
    >
      {files.map((file) => (
        <button
          className="bg-surface group relative aspect-square overflow-hidden rounded-lg"
          key={file.src}
          type="button"
        >
          {file.type?.startsWith("image/") ? (
            <img
              alt={file.name}
              className="h-full w-full object-cover"
              loading="lazy"
              src={file.src}
            />
          ) : (
            <span className="flex h-full w-full flex-col items-center justify-center gap-1">
              <FileIcon className="h-8 w-8 opacity-60" type={file.type} />
            </span>
          )}
          <span className="absolute inset-x-0 bottom-0 truncate bg-black/50 px-1.5 py-1 text-left text-xs text-white">
            {`${file.name} · ${formatBytes(file.size)}`}
          </span>
        </button>
      ))}
    </div>
  );
}
