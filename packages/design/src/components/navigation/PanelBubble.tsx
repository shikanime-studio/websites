import type { RefObject } from "react";
import { Tooltip } from "@astryxdesign/core/Tooltip";
import { useEffect } from "react";
import { replayFocus } from "./replay-focus";

/** The name over a key that opens a panel. It waits for the panel to close. */
export function PanelBubble({
  keyRef,
  label,
}: {
  keyRef: RefObject<HTMLButtonElement | null>;
  label: string;
}) {
  useEffect(
    () => (keyRef.current ? replayFocus(keyRef.current) : undefined),
    [keyRef],
  );
  return <Tooltip anchorRef={keyRef} content={label} />;
}
