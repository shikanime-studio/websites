import type { PreviewFile } from "./file-source";
import type { PreviewKind } from "./media-type";
import { Spinner } from "@astryxdesign/core/Spinner";
import { useAtomValue } from "@effect/atom-react";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useState } from "react";
import { FileIcon } from "./FileIcon";
import { kindOf, mediaTypeOf } from "./media-type";
import { NoPreview } from "./NoPreview";
import { previewTextAtom, previewUrlAtom } from "./preview-atoms";

/**
 * A file as large as there is room for: a photo, RAW or not, a video, a sound,
 * a PDF or a text. Anything else says that it cannot be shown.
 */
export function FilePreview({ file }: { file: PreviewFile }) {
  const type = mediaTypeOf(file.name, file.type);
  const kind = kindOf(type);
  if (kind === "other") return <NoPreview type={type} />;
  if (kind === "text") return <TextPreview file={file} type={type} />;
  return <MediaPreview file={file} type={type} kind={kind} />;
}

interface KnownProps {
  file: PreviewFile;
  type: string | undefined;
}

function TextPreview({ file, type }: KnownProps) {
  const result = useAtomValue(previewTextAtom(file.source));
  return AsyncResult.match(result, {
    onInitial: () => <Loading file={file} />,
    onFailure: () => <NoPreview type={type} />,
    onSuccess: ({ value: { text, isCut } }) => (
      <pre
        aria-label={file.name}
        className="bg-surface text-primary m-0 max-h-full w-full max-w-4xl overflow-auto rounded-lg p-4 text-left text-sm break-words whitespace-pre-wrap shadow-2xl"
        // A long text can be scrolled with the keyboard.
        // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
        tabIndex={0}
      >
        {isCut ? `${text}…` : text}
      </pre>
    ),
  });
}

interface MediaPreviewProps extends KnownProps {
  kind: Exclude<PreviewKind, "text" | "other">;
}

function MediaPreview({ file, type, kind }: MediaPreviewProps) {
  const result = useAtomValue(previewUrlAtom(file.source, type));
  const [failed, setFailed] = useState<string | null>(null);
  return AsyncResult.match(result, {
    onInitial: () => <Loading file={file} />,
    onFailure: () => <NoPreview type={type} />,
    onSuccess: ({ value: url }) => {
      // The browser does not know every format of a family.
      if (failed === url) return <NoPreview type={type} />;
      const shared = {
        src: url,
        onError: () => setFailed(url),
      };
      const shape =
        "animate-fade-in max-h-full max-w-full rounded-lg object-contain shadow-2xl";
      switch (kind) {
        case "image":
        case "raw":
          return <img key={url} {...shared} alt={file.name} className={shape} />;
        case "video":
          return (
            <video
              key={url} {...shared}
              aria-label={file.name}
              autoPlay
              className={shape}
              controls
              loop
              playsInline
            >
              <track kind="captions" />
            </video>
          );
        case "audio":
          return (
            <div className="flex w-full max-w-md flex-col items-center gap-6">
              <FileIcon type={type} className="h-32 w-32 opacity-30" />
              <audio
                key={url} {...shared}
                aria-label={file.name}
                className="w-full"
                controls
              >
                <track kind="captions" />
              </audio>
            </div>
          );
        case "pdf":
          return (
            <object
              aria-label={file.name}
              className="animate-fade-in h-full w-full rounded-lg shadow-2xl"
              data={url}
              key={url}
              type={type}
            >
              <NoPreview type={type} />
            </object>
          );
      }
    },
  });
}

function Loading({ file }: { file: PreviewFile }) {
  return <Spinner aria-label={`Loading ${file.name}`} size="lg" />;
}
