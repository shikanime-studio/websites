import { useAtomValue } from "@effect/atom-react";
import { currentPlaceAtom } from "../../lib/ui-atoms";

/** Whether photos are open, or wait for the browser to open them again. */
export function useHasPhotos(): boolean {
  return useAtomValue(currentPlaceAtom) !== null;
}
