import { useAtomValue } from "@effect/atom-react";
import { fitSize, longEdgeOf } from "@shikanime-studio/images";
import { editedSizeAtom } from "../../lib/crop/crop-atoms";
import { settledOptionsAtom } from "../../lib/export/export-atoms";

/** How large the photo on screen becomes, once it is known. */
export function useExportedSize() {
  const { resize } = useAtomValue(settledOptionsAtom);
  const size = useAtomValue(editedSizeAtom);
  return size && fitSize(size.width, size.height, longEdgeOf(size, resize));
}
