import type { OpenPhoto } from "@shikanime-studio/images/worker";
import type { FileItem } from "../lib/fs";
import { Spinner } from "@astryxdesign/core/Spinner";
import { Text } from "@astryxdesign/core/Text";
import { useAtomSuspense } from "@effect/atom-react";
import { useDrawing } from "../hooks/useDrawing";
import { useModal } from "../hooks/useModal";
import { openPhotoAtom, thumbnailAtom } from "../lib/photo-atoms";
import { FullscreenModal } from "./FullscreenModal";
import { FullscreenNavigation } from "./FullscreenNavigation";
import { PhotoCanvas } from "./PhotoCanvas";
import { UnsupportedFile } from "./UnsupportedFile";

/** A photo of any format, drawn with its edits. */
export function PhotoViewer({ fileItem }: { fileItem: FileItem }) {
  const photo = useAtomSuspense(openPhotoAtom(fileItem)).value;
  return photo ? (
    <EditedPhoto photo={photo} name={fileItem.handle.name} />
  ) : (
    <PlainPhoto fileItem={fileItem} />
  );
}

function EditedPhoto({ photo, name }: { photo: OpenPhoto; name: string }) {
  const drawing = useDrawing(photo);
  const { modal, setModal } = useModal();
  const isFullscreen = modal === "fullscreen";

  if (!drawing?.bitmap) {
    return <Spinner size="lg" shade="onMedia" aria-label="Loading image" />;
  }

  return (
    <>
      <PhotoCanvas
        bitmap={drawing.bitmap}
        label={name}
        className="animate-fade-in max-h-full max-w-full rounded-lg object-contain shadow-2xl"
        onDoubleClick={() => setModal("fullscreen")}
      />
      <FullscreenModal
        open={isFullscreen}
        onClose={() => setModal(undefined)}
      >
        <FullscreenNavigation>
          {isFullscreen && (
            <PhotoCanvas
              bitmap={drawing.bitmap}
              label={name}
              className="max-h-full max-w-full object-contain"
            />
          )}
        </FullscreenNavigation>
      </FullscreenModal>
    </>
  );
}

const PlainLongEdge = 2048;

/** Without a GPU the photo can still be looked at. */
function PlainPhoto({ fileItem }: { fileItem: FileItem }) {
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
          Edits are not shown: this browser has no WebGPU.
        </Text>
      </figcaption>
    </figure>
  );
}
