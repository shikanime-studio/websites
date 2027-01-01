import type { FileItem } from "../../lib/photos/fs";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { StudioLoading } from "@shikanime-studio/design";
import { PreviewDialog } from "@shikanime-studio/preview";
import { useEffect } from "react";
import { useGallery } from "../../hooks/photos/useGallery";
import { useModal } from "../../hooks/useModal";
import { useWords } from "../../i18n/messages";
import { editedSizeAtom } from "../../lib/crop/crop-atoms";
import { isCroppingAtom } from "../../lib/edits/edits-atoms";
import { isOverWindowAtom } from "../../lib/photos/viewport-atoms";
import { shownWatermarkAtom } from "../../lib/watermark/watermark-atoms";
import { PhotoCanvas } from "./PhotoCanvas";

interface WholeWindowProps {
  fileItem: FileItem;
  /** Null while it is drawn. */
  bitmap: ImageBitmap | null;
}

/**
 * The photo over the whole window. It stays open from one photo to the next: if
 * it opened again for each, the button under the pointer would show its tooltip
 * again, and that would take the first Escape.
 */
export function WholeWindow({ fileItem, bitmap }: WholeWindowProps) {
  const t = useWords();
  const isCropping = useAtomValue(isCroppingAtom);
  const watermark = useAtomValue(shownWatermarkAtom);
  const { modal, setModal } = useModal();
  const { files, selectedIndex, navigateNext, navigatePrevious } = useGallery();
  const isOpen = modal === "fullscreen" && !isCropping;
  const setOverWindow = useAtomSet(isOverWindowAtom);
  useEffect(() => {
    setOverWindow(isOpen);
    return () => setOverWindow(false);
  }, [isOpen, setOverWindow]);
  const size = useAtomValue(editedSizeAtom);
  return (
    <PreviewDialog
      label={fileItem.name}
      onClose={() => setModal(undefined)}
      onNext={selectedIndex < files.length - 1 ? navigateNext : undefined}
      onPrevious={selectedIndex > 0 ? navigatePrevious : undefined}
      open={isOpen}
    >
      {bitmap ? (
        <PhotoCanvas
          bitmap={bitmap}
          watermark={watermark}
          label={fileItem.name}
          className="h-full w-full object-contain"
          // No larger than it is, also until it is drawn for the window.
          style={{ maxWidth: size?.width, maxHeight: size?.height }}
        />
      ) : (
        <StudioLoading label={t("photos.loading")} size="lg" />
      )}
    </PreviewDialog>
  );
}
