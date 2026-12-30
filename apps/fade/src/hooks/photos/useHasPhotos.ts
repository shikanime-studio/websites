import { useAtomValue } from "@effect/atom-react";
import { openPlaceAtom, waitingFolderAtom } from "../../lib/ui-atoms";

/** Whether photos are open, or wait for the browser to open them again. */
export function useHasPhotos(): boolean {
  const place = useAtomValue(openPlaceAtom);
  const waiting = useAtomValue(waitingFolderAtom);
  return place !== null || waiting !== null;
}
