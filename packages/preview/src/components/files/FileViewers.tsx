import type { ReactNode } from "react";
import type { PreviewFile } from "../../file-source";
import { Spinner } from "@astryxdesign/core/Spinner";
import { useAtomValue } from "@effect/atom-react";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useState } from "react";
import { previewTextAtom, previewUrlAtom } from "../../preview-atoms";
import { usePreviewWords } from "../../words";
import { FileIcon } from "./FileIcon";
import { NoPreview } from "./NoPreview";

/** What shows each kind of file, as large as there is room for. */

export interface ViewerProps {
  readonly file: PreviewFile;
  /** Its media type, where that is known. */
  readonly type: string | undefined;
}

const Shape = "animate-fade-in max-h-full max-w-full object-contain";

/** A photo, by the JPEG inside it where it is RAW. */
export function ImageViewer({ file, type }: ViewerProps) {
  return (
    <Media file={file} type={type}>
      {(url, onError) => (
        <img
          key={url}
          alt={file.name}
          className={Shape}
          onError={onError}
          src={url}
        />
      )}
    </Media>
  );
}

export function VideoViewer({ file, type }: ViewerProps) {
  return (
    <Media file={file} type={type}>
      {(url, onError) => (
        <video
          key={url}
          aria-label={file.name}
          autoPlay
          className={Shape}
          controls
          loop
          onError={onError}
          playsInline
          src={url}
        >
          <track kind="captions" />
        </video>
      )}
    </Media>
  );
}

export function AudioViewer({ file, type }: ViewerProps) {
  return (
    <Media file={file} type={type}>
      {(url, onError) => (
        <div className="flex w-full max-w-md flex-col items-center gap-6">
          <FileIcon type={type} className="h-32 w-32 opacity-30" />
          <audio
            key={url}
            aria-label={file.name}
            className="w-full"
            controls
            onError={onError}
            src={url}
          >
            <track kind="captions" />
          </audio>
        </div>
      )}
    </Media>
  );
}

export function PdfViewer({ file, type }: ViewerProps) {
  return (
    <Media file={file} type={type}>
      {(url) => (
        <object
          key={url}
          aria-label={file.name}
          className="animate-fade-in h-full w-full"
          data={url}
          type={type}
        >
          <NoPreview type={type} />
        </object>
      )}
    </Media>
  );
}

/** The start of a text, as it is written. */
export function TextViewer({ file, type }: ViewerProps) {
  const result = useAtomValue(previewTextAtom(file.source));
  return AsyncResult.match(result, {
    onInitial: () => <Loading file={file} />,
    onFailure: () => <NoPreview type={type} />,
    onSuccess: ({ value: { text, isCut } }) => (
      <pre
        aria-label={file.name}
        className="bg-surface text-primary m-0 max-h-full w-full max-w-4xl overflow-auto p-4 text-left text-sm break-words whitespace-pre-wrap"
        // A long text can be scrolled with the keyboard.
        // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
        tabIndex={0}
      >
        {isCut ? `${text}…` : text}
      </pre>
    ),
  });
}

interface MediaProps extends ViewerProps {
  readonly children: (url: string, onError: () => void) => ReactNode;
}

/** What the browser shows from an address. */
function Media({ file, type, children }: MediaProps) {
  const result = useAtomValue(previewUrlAtom(file.source, type));
  const [failed, setFailed] = useState<string | null>(null);
  return AsyncResult.match(result, {
    onInitial: () => <Loading file={file} />,
    onFailure: () => <NoPreview type={type} />,
    onSuccess: ({ value: url }) =>
      // The browser does not know every format of a family.
      failed === url ? (
        <NoPreview type={type} />
      ) : (
        children(url, () => setFailed(url))
      ),
  });
}

function Loading({ file }: { file: PreviewFile }) {
  return (
    <Spinner aria-label={usePreviewWords().loading(file.name)} size="lg" />
  );
}
