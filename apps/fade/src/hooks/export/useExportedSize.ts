import { useAtomValue } from "@effect/atom-react";
import { fitSize } from "@shikanime-studio/images";
import { editedSizeAtom } from "../../lib/crop/crop-atoms";
import { settledOptionsAtom } from "../../lib/export/export-atoms";

/** How large the photo on screen becomes, once it is known. */
export function useExportedSize() {
  const { longEdge } = useAtomValue(settledOptionsAtom);
  const size = useAtomValue(editedSizeAtom);
  return size && fitSize(size.width, size.height, longEdge);
}
