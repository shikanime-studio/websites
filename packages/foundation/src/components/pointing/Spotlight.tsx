import { useEffect, useEffectEvent, useRef } from "react";
import { usePointedBox } from "../../pointing/use-pointed-box";

/**
 * Shows where a found thing is. It lies over the whole page, and under the
 * window of the search, as that opens after it.
 */
export function Spotlight({ onShown }: { onShown: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const { box, turn, state } = usePointedBox();
  const tellShown = useEffectEvent(onShown);
  useEffect(() => {
    const layer = ref.current;
    layer?.showPopover();
    tellShown();
    return () => layer?.hidePopover();
  }, []);

  return (
    <div
      ref={ref}
      aria-hidden
      popover="manual"
      className="pointer-events-none fixed inset-0 m-0 h-full max-h-none w-full max-w-none overflow-hidden border-0 bg-transparent p-0"
    >
      {box && (
        <div
          key={state === "chosen" ? turn : "marked"}
          className="spotlight"
          data-state={state}
          style={{ ...box }}
        />
      )}
    </div>
  );
}
