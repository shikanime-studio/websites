import type { FileItem } from "../lib/fs";
import { Spinner } from "@astryxdesign/core/Spinner";
import { Text } from "@astryxdesign/core/Text";
import { useAtomSet, useAtomSuspense, useAtomValue } from "@effect/atom-react";
import { NoGpu } from "@shikanime-studio/images";
import { Cause } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useModal } from "../hooks/useModal";
import { cropAtom, cropRatioAtom } from "../lib/crop-atoms";
import { editActionAtom, isCroppingAtom } from "../lib/edits-atoms";
import { drawingAtom, thumbnailAtom } from "../lib/photo-atoms";
import { CropFrame } from "./CropFrame";
import { FullscreenModal } from "./FullscreenModal";
import { FullscreenNavigation } from "./FullscreenNavigation";
import { PhotoCanvas } from "./PhotoCanvas";
import { UnsupportedFile } from "./UnsupportedFile";
import { ZoomablePhoto } from "./ZoomablePhoto";

/** A photo of any format, drawn with its edits. */
export function PhotoViewer({ fileItem }: { fileItem: FileItem }) {
  const drawing = useAtomValue(drawingAtom(fileItem));
  return AsyncResult.match(drawing, {
    onInitial: () => (
      <Spinner size="lg" shade="onMedia" aria-label="Loading image" />
    ),
    onFailure: ({ cause }) => {
      const hasGpu = !(Cause.squash(cause) instanceof NoGpu);
      return <PlainPhoto fileItem={fileItem} hasGpu={hasGpu} />;
    },
    onSuccess: ({ value }) => (
      <EditedPhoto fileItem={fileItem} bitmap={value.bitmap} />
    ),
  });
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
        label={fileItem.handle.name}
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
  const { modal, setModal } = useModal();
  const isFullscreen = modal === "fullscreen";

  if (isCropping) return <CroppingPhoto fileItem={fileItem} bitmap={bitmap} />;
  return (
    <>
      <ZoomablePhoto
        fileItem={fileItem}
        bitmap={bitmap}
        onDoubleClick={() => setModal("fullscreen")}
      />
      <FullscreenModal
        open={isFullscreen}
        onClose={() => setModal(undefined)}
      >
        <FullscreenNavigation>
          {isFullscreen && (
            <PhotoCanvas
              bitmap={bitmap}
              label={fileItem.handle.name}
              className="max-h-full max-w-full object-contain"
            />
          )}
        </FullscreenNavigation>
      </FullscreenModal>
    </>
  );
}

const PlainLongEdge = 2048;

interface PlainPhotoProps {
  fileItem: FileItem;
  hasGpu: boolean;
}

/** Without a GPU, or on one that fails, the photo can still be looked at. */
function PlainPhoto({ fileItem, hasGpu }: PlainPhotoProps) {
  const url = useAtomSuspense(thumbnailAtom(fileItem, PlainLongEdge)).value;
  if (!url) return <UnsupportedFile mimeType={fileItem.mimeType} />;

  return (
    <figure className="m-0 flex h-full flex-col items-center justify-center gap-4">
      <img
        src={url}
        alt={fileItem.handle.name}
        className="min-h-0 max-w-full rounded-lg object-contain shadow-2xl"
      />
      <figcaption>
        <Text type="label">
          {hasGpu
            ? "Edits are not shown: the photo could not be drawn."
            : "Edits are not shown: this browser has no WebGPU."}
        </Text>
      </figcaption>
    </figure>
  );
}
