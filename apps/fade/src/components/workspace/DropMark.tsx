import { useAtomValue } from "@effect/atom-react";
import { heldPanelsAtom, heldToolAtom } from "../../lib/workspace/panel-atoms";

/** Where held panels or a held tool go when they are let go. */
export function DropMark() {
  const panels = useAtomValue(heldPanelsAtom);
  const tool = useAtomValue(heldToolAtom);
  const to = panels?.to ?? tool?.to;
  if (!to) return null;
  const { left, top, width, height } = to.mark;
  return (
    <div
      className="border-accent-bg bg-accent-bg/10 pointer-events-none absolute z-20 border-2 border-dashed"
      style={{ left, top, width, height }}
    />
  );
}
