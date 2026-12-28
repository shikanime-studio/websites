import type { AtHand } from "../../lib/workspace/tools";
import { useAtomValue } from "@effect/atom-react";
import { isDriveConnectedAtom } from "../../lib/drive/drive-atoms";
import { hasLayerAtom } from "../../lib/edits/edits-atoms";

/** What there is to work with in a panel. */
export function useAtHand(): AtHand {
  const hasLayer = useAtomValue(hasLayerAtom);
  const hasDrive = useAtomValue(isDriveConnectedAtom);
  return { hasLayer, hasDrive, isPhone: false };
}
