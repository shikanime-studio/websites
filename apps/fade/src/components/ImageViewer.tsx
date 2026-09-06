import type { FileItem } from "@shikanime-studio/fs";
import { Spinner } from "@astryxdesign/core/Spinner";
import { useAtom, useAtomSuspense  } from "@effect/atom-react";
import { useEffect, useState } from "react";
import { useModal } from "../hooks/useModal";
import { useObjectUrl } from "../hooks/useObjectUrl";
import { fileAtom } from "../lib/photo-atoms";
import { imageElementAtom } from "../lib/ui-atoms";
import { FileIcon } from "./FileIcon";
import { FullscreenModal } from "./FullscreenModal";
import { FullscreenNavigation } from "./FullscreenNavigation";
import { ImageRender } from "./ImageRender";

interface ImageViewerProps {
  fileItem?: FileItem;
}

export function ImageViewer({ fileItem }: ImageViewerProps) {
  const file = useAtomSuspense(fileAtom(fileItem ?? null)).value;
  const { url } = useObjectUrl(file ?? null);
  const setImage = useAtom(imageElementAtom)[1];
  const { modal, setModal } = useModal();
  const [loadedImage, setLoadedImage] = useState<HTMLImageElement | null>(null);
  const [prevUrl, setPrevUrl] = useState<string | null>(null);

  if (url !== prevUrl) {
    setPrevUrl(url ?? null);
    setLoadedImage(null);
  }

  useEffect(() => {
    if (!file || !url || !(fileItem?.mimeType?.startsWith("image/") ?? false)) {
      setImage(null);
    }
  }, [file, url, fileItem?.mimeType, setImage]);

  if (!file || !url) return null;

  return (
    <>
      {fileItem?.mimeType?.startsWith("image/") ? (
        <>
          <img
            src={url}
            alt={fileItem?.handle.name}
            className="hidden"
            onLoad={(e) => {
              const img = e.currentTarget;
              setLoadedImage(img);
              setImage(img);
            }}
          />
          <div className="contents">
            {loadedImage ? (
              <ImageRender
                image={loadedImage}
                className="animate-fade-in max-h-full max-w-full rounded-lg object-contain shadow-2xl"
                onDoubleClick={() => {
                  setModal("fullscreen");
                }}
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center">
                <Spinner size="lg" shade="onMedia" aria-label="Loading image" />
              </div>
            )}
          </div>
          <FullscreenModal
            open={modal === "fullscreen"}
            onClose={() => {
              setModal(undefined);
            }}
          >
            <FullscreenNavigation>
              {loadedImage && (
                <ImageRender
                  image={loadedImage}
                  className="max-h-full max-w-full object-contain"
                />
              )}
            </FullscreenNavigation>
          </FullscreenModal>
        </>
      ) : fileItem?.mimeType?.startsWith("video/") ? (
        <video
          key={url}
          src={url}
          className="animate-fade-in max-h-full max-w-full rounded-lg shadow-2xl"
          controls
          autoPlay
          loop
        >
          <track kind="captions" />
        </video>
      ) : (
        <object
          data={url}
          type={fileItem?.mimeType}
          className="animate-fade-in h-full w-full rounded-lg object-contain shadow-2xl"
        >
          <div className="flex h-full flex-col items-center justify-center gap-4 opacity-50">
            <FileIcon
              type={fileItem?.mimeType}
              className="h-32 w-32 opacity-30"
            />
            <p className="m-0 text-xl font-medium">
              Preview not available for this file type
            </p>
          </div>
        </object>
      )}
    </>
  );
}
