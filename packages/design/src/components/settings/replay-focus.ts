const isStillFocused = (key: HTMLElement) => document.activeElement === key;

/**
 * Tells of the focus on a key once the browser is done. It gives the focus back
 * while it closes a panel, and Astryx's tooltip opens on that at once, which no
 * browser allows before the panel is closed.
 */
export function replayFocus(key: HTMLElement): () => void {
  const replay = () => {
    if (isStillFocused(key))
      key.dispatchEvent(new FocusEvent("focusin", { bubbles: true }));
  };
  const hold = (event: FocusEvent) => {
    // Its own replay comes from here, and goes through.
    if (!event.isTrusted) return;
    event.stopImmediatePropagation();
    window.setTimeout(replay);
  };
  key.addEventListener("focusin", hold, { capture: true });
  return () => {
    key.removeEventListener("focusin", hold, { capture: true });
  };
}
