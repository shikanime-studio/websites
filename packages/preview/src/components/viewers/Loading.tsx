import type { PreviewFile } from "../../file-source";
import { StudioLoading } from "@shikanime-studio/design";
import { usePreviewWords } from "../../words";

/** Until there is something to show. */
export function Loading({ file }: { file: PreviewFile }) {
  return (
    <StudioLoading label={usePreviewWords().loading(file.name)} size="lg" />
  );
}
