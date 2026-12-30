import { placeBubble } from "./place";

/** As long as Astryx's own waits, in milliseconds. */
const BeforeShowing = 200;
const BeforeHiding = 100;

const keyOf = (target: EventTarget | null) =>
  target instanceof Element
    ? target.closest<HTMLElement>("[data-bubble]")
    : null;

/**
 * Shows what `data-bubble` says over a key without words, for the sites made
 * with Astro and the apps without Astryx's buttons. Once for each page. The
 * others have the tooltips of Astryx, which this does the same as: a mouse or
 * the keyboard on the key shows it, and Escape or a press hides it.
 */
export function followBubbles() {
  if (document.getElementById("studio-bubble")) return;
  const bubble = document.createElement("div");
  bubble.className = "studio-bubble";
  bubble.id = "studio-bubble";
  bubble.popover = "manual";
  bubble.role = "tooltip";
  document.body.appendChild(bubble);

  let shownFor: HTMLElement | null = null;
  let wait: number | undefined;

  const hide = () => {
    window.clearTimeout(wait);
    shownFor?.removeAttribute("aria-describedby");
    shownFor = null;
    bubble.hidePopover();
  };
  const show = (key: HTMLElement) => {
    hide();
    bubble.textContent = key.getAttribute("data-bubble") ?? "";
    bubble.showPopover();
    const { left, top } = placeBubble(
      key.getBoundingClientRect(),
      bubble.getBoundingClientRect(),
      document.documentElement.clientWidth,
    );
    bubble.style.left = `${String(left)}px`;
    bubble.style.top = `${String(top)}px`;
    key.setAttribute("aria-describedby", bubble.id);
    shownFor = key;
  };
  const later = (act: () => void, after: number) => {
    window.clearTimeout(wait);
    wait = window.setTimeout(act, after);
  };

  document.addEventListener("pointerover", ({ pointerType, target }) => {
    // A finger that presses the key has no need to be told what it does.
    if (pointerType === "touch") return;
    const key = keyOf(target);
    // The pointer may go onto the bubble, to read it.
    if (target === bubble || (key && key === shownFor))
      window.clearTimeout(wait);
    else if (key) later(() => show(key), BeforeShowing);
    else later(hide, BeforeHiding);
  });
  document.addEventListener("focusin", ({ target }) => {
    const key = keyOf(target);
    // Later, as the browser may give the key its focus back while a panel closes.
    if (key?.matches(":focus-visible")) later(() => show(key), 0);
  });
  document.addEventListener("focusout", hide);
  document.addEventListener("pointerdown", hide);
  document.addEventListener("scroll", hide, { passive: true });
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || !shownFor) return;
    // It puts away the bubble only, and not what lies under it.
    event.preventDefault();
    hide();
  });
}
