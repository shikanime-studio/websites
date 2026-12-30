import type { AtHand } from "../../lib/workspace/tools";
import { useAtomValue } from "@effect/atom-react";
import { isDriveConnectedAtom } from "../../lib/drive/drive-atoms";
import { hasLayerAtom, hasMaskAtom } from "../../lib/edits/edits-atoms";

/** What there is to work with in a panel. */
export function useAtHand(): AtHand {
  const hasLayer = useAtomValue(hasLayerAtom);
  const hasMask = useAtomValue(hasMaskAtom);
  const hasDrive = useAtomValue(isDriveConnectedAtom);
  return { hasLayer, hasMask, hasDrive, isPhone: false };
}
