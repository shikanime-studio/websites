import type { ReactNode } from "react";
import { Tooltip } from "@astryxdesign/core/Tooltip";
import { useEffect, useRef } from "react";
import { replayFocus } from "./replay-focus";

/** The header stays from page to page, and what leads to one is done with it. */
const closeBehindLinks = (panel: HTMLElement) => {
  const close = ({ target }: MouseEvent) => {
    if (target instanceof Element && target.closest("a")) panel.hidePopover();
  };
  panel.addEventListener("click", close);
  return () => {
    panel.removeEventListener("click", close);
  };
};

/**
 * A key of the header, and the panel that it opens under it. The browser opens
 * and closes it, so it works before the page's scripts have run.
 */
export function PanelKey({
  id,
  label,
  icon,
  children,
}: {
  id: string;
  label: string;
  icon: ReactNode;
  children: ReactNode;
}) {
  const keyRef = useRef<HTMLButtonElement>(null);
  useEffect(
    () => (keyRef.current ? replayFocus(keyRef.current) : undefined),
    [],
  );
  return (
    <>
      <button
        aria-label={label}
        className="studio-settings-key"
        popoverTarget={id}
        ref={keyRef}
        type="button"
      >
        {icon}
      </button>
      <section
        aria-label={label}
        className="studio-settings-panel"
        id={id}
        popover="auto"
        ref={closeBehindLinks}
      >
        {children}
      </section>
      <Tooltip anchorRef={keyRef} content={label} />
    </>
  );
}
