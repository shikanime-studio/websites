import type { Box } from "../../tiles/grid-boxes";
import { useHeld } from "../../tiles/tiles-context";

/** Where held panels go when they are let go, or something else that is held. */
export function DropMark({ mark }: { mark: Box | undefined }) {
  const { held } = useHeld();
  const at = held?.to?.mark ?? mark;
  if (!at) return null;
  const { left, top, width, height } = at;
  return (
    <div className="studio-tiles__drop" style={{ left, top, width, height }} />
  );
}
