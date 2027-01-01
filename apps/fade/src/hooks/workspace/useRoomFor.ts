import type { Panel } from "../../lib/workspace/panel-atoms";
import { useIsSmall, useIsWide } from "../useIsPhone";

/** Which panels are open at first. Until one is folded, the photo comes first. */
export function useRoomFor() {
  const isWide = useIsWide();
  const isSmall = useIsSmall();
  const starts: Readonly<Record<Panel["startsIn"], boolean>> = {
    any: true,
    medium: !isSmall,
    wide: isWide && !isSmall,
    asked: false,
  };
  return (startsIn: Panel["startsIn"]) => starts[startsIn];
}
