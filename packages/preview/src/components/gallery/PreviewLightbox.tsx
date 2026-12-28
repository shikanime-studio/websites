import type { PreviewFile } from "../../file-source";
import { Button } from "@astryxdesign/core/Button";
import { useHotkey } from "@tanstack/react-hotkeys";
import { Download } from "lucide-react";
import { usePreviewWords } from "../../words";
import { FilePreview } from "../files/FilePreview";
import { PreviewDialog } from "./PreviewDialog";

interface PreviewLightboxProps {
  files: readonly PreviewFile[];
  /** Which one is open, or `null` when none is. */
  open: number | null;
  onOpen: (index: number | null) => void;
}

/** One file at a time over the whole window, with the arrows to the others. */
export function PreviewLightbox({ files, open, onOpen }: PreviewLightboxProps) {
  const words = usePreviewWords();
  const index = open ?? -1;
  const file = files[index];
  const goTo = (target: number) =>
    file && files[target] ? () => onOpen(target) : undefined;
  const previous = goTo(index - 1);
  const next = goTo(index + 1);

  useHotkey("ArrowLeft", () => previous?.(), { enabled: !!previous });
  useHotkey("ArrowRight", () => next?.(), { enabled: !!next });

  return (
    <PreviewDialog
      label={file?.name ?? words.preview}
      onClose={() => onOpen(null)}
      onNext={next}
      onPrevious={previous}
      open={!!file}
    >
      {file ? <FilePreview file={file} /> : null}
      {file?.downloadUrl ? (
        <div className="absolute top-4 left-4">
          <Button
            href={file.downloadUrl}
            icon={<Download className="h-4 w-4" />}
            label={words.downloadOf(file.name)}
            size="sm"
          >
            {words.download}
          </Button>
        </div>
      ) : null}
      {files.length > 1 ? (
        <span className="absolute bottom-2 left-1/2 -translate-x-1/2 bg-white/10 px-3 py-1 font-mono text-xs text-white">
          {`${String(index + 1)} / ${String(files.length)}`}
        </span>
      ) : null}
    </PreviewDialog>
  );
}
