import type { PreviewFile } from "../../file-source";
import { IconButton } from "@astryxdesign/core/IconButton";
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
      actions={file ? <DownloadButton file={file} /> : null}
      label={file?.name ?? words.preview}
      onClose={() => onOpen(null)}
      onNext={next}
      onPrevious={previous}
      open={!!file}
      place={
        files.length > 1
          ? `${String(index + 1)} / ${String(files.length)}`
          : undefined
      }
    >
      {file ? <FilePreview file={file} /> : null}
    </PreviewDialog>
  );
}

/** Saves the file, when it is behind an address. */
function DownloadButton({ file }: { file: PreviewFile }) {
  const words = usePreviewWords();
  if (!file.downloadUrl) return null;
  return (
    <IconButton
      href={file.downloadUrl}
      icon={<Download className="text-on-dark h-6 w-6" />}
      label={words.downloadOf(file.name)}
      tooltip={words.download}
      variant="ghost"
    />
  );
}
