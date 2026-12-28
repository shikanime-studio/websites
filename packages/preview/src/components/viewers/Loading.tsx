import type { PreviewFile } from "../../file-source";
import { Spinner } from "@astryxdesign/core/Spinner";
import { usePreviewWords } from "../../words";

/** Until there is something to show. */
export function Loading({ file }: { file: PreviewFile }) {
  return (
    <Spinner aria-label={usePreviewWords().loading(file.name)} size="lg" />
  );
}
