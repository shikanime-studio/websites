import type { FileItem } from "../../lib/photos/fs";
import { Link } from "@astryxdesign/core/Link";
import { Text } from "@astryxdesign/core/Text";
import { useAtomSet, useAtomSuspense, useAtomValue } from "@effect/atom-react";
import { StudioLoading } from "@shikanime-studio/design";
import { NoPreview, PreviewDialog } from "@shikanime-studio/preview";
import { Cause } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useId } from "react";
import { useGallery } from "../../hooks/photos/useGallery";
import { useModal } from "../../hooks/useModal";
import { useWords } from "../../i18n/messages";
import { cropAtom, cropRatioAtom } from "../../lib/crop/crop-atoms";
import { editActionAtom, isCroppingAtom } from "../../lib/edits/edits-atoms";
import { whyPlain } from "../../lib/photos/draw-reason";
import { hasNoGpuAtom } from "../../lib/photos/gallery-atoms";
import { drawingAtom, plainPhotoAtom } from "../../lib/photos/photo-atoms";
import { CropFrame } from "../crop/CropFrame";
import { PhotoCanvas } from "./PhotoCanvas";
import { ZoomablePhoto } from "./ZoomablePhoto";
import { ZoomControls } from "./ZoomControls";

/** A photo of any format, drawn with its edits. */
export function PhotoViewer({ fileItem }: { fileItem: FileItem }) {
  const t = useWords();
  const drawing = useAtomValue(drawingAtom(fileItem));
  const bitmap = AsyncResult.isSuccess(drawing) ? drawing.value.bitmap : null;
  return (
    <>
      {AsyncResult.match(drawing, {
        onInitial: () => (
          <StudioLoading label={t("photos.loading")} size="lg" />
        ),
        onFailure: ({ cause }) => (
          <PlainPhoto
            fileItem={fileItem}
            why={t(...whyPlain(Cause.squash(cause)))}
          />
        ),
        onSuccess: ({ value }) => (
          <EditedPhoto fileItem={fileItem} bitmap={value.bitmap} />
        ),
      })}
      {!AsyncResult.isFailure(drawing) && (
        <WholeWindow fileItem={fileItem} bitmap={bitmap} />
      )}
    </>
  );
}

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
function WholeWindow({ fileItem, bitmap }: WholeWindowProps) {
  const t = useWords();
  const isCropping = useAtomValue(isCroppingAtom);
  const { modal, setModal } = useModal();
  const { files, selectedIndex, navigateNext, navigatePrevious } = useGallery();
  return (
    <PreviewDialog
      label={fileItem.name}
      onClose={() => setModal(undefined)}
      onNext={selectedIndex < files.length - 1 ? navigateNext : undefined}
      onPrevious={selectedIndex > 0 ? navigatePrevious : undefined}
      open={modal === "fullscreen" && !isCropping}
    >
      {bitmap ? (
        <PhotoCanvas
          bitmap={bitmap}
          label={fileItem.name}
          className="max-h-full max-w-full object-contain"
        />
      ) : (
        <StudioLoading label={t("photos.loading")} size="lg" />
      )}
    </PreviewDialog>
  );
}

/** The photo with what is cut off, and a frame around the rest. */
function CroppingPhoto({ fileItem, bitmap }: EditedPhotoProps) {
  const crop = useAtomValue(cropAtom);
  const ratio = useAtomValue(cropRatioAtom);
  const dispatch = useAtomSet(editActionAtom);
  return (
    <div className="relative h-full w-full">
      <PhotoCanvas
        bitmap={bitmap}
        label={fileItem.name}
        className="h-full w-full object-contain"
      />
      <CropFrame
        size={bitmap}
        crop={crop}
        ratio={ratio}
        onChange={(patch) => dispatch({ _tag: "crop", patch })}
      />
    </div>
  );
}

interface EditedPhotoProps {
  fileItem: FileItem;
  bitmap: ImageBitmap;
}

function EditedPhoto({ fileItem, bitmap }: EditedPhotoProps) {
  const isCropping = useAtomValue(isCroppingAtom);
  const { setModal } = useModal();
  if (isCropping) return <CroppingPhoto fileItem={fileItem} bitmap={bitmap} />;
  return (
    <ZoomablePhoto
      fileItem={fileItem}
      bitmap={bitmap}
      onDoubleClick={() => setModal("fullscreen")}
    />
  );
}

interface PlainPhotoProps {
  fileItem: FileItem;
  /** Why there are no edits to see. */
  why: string;
}

/** Without a GPU, or on one that fails, the photo can still be looked at. */
function PlainPhoto({ fileItem, why }: PlainPhotoProps) {
  const t = useWords();
  const url = useAtomSuspense(plainPhotoAtom(fileItem)).value;
  const hasNoGpu = useAtomValue(hasNoGpuAtom);
  const reason = useId();
  if (!url) return <NoPreview type={fileItem.mimeType} />;

  return (
    <figure className="m-0 flex h-full flex-col items-center justify-center gap-4">
      <img
        src={url}
        alt={fileItem.name}
        className="min-h-0 max-w-full object-contain"
      />
      {hasNoGpu && <ZoomControls offBecause={reason} />}
      <figcaption className="text-center">
        <span id={reason}>
          <Text type="label">{why}</Text>
        </span>{" "}
        <Link href="/compatibility" type="label">
          {t("compat.see")}
        </Link>
      </figcaption>
    </figure>
  );
}
