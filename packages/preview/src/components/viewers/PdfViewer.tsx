import type { ViewerProps } from "../../viewer-props";
import { NoPreview } from "../files/NoPreview";
import { Media } from "./Media";

/** A document, in the reader of the browser. */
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
