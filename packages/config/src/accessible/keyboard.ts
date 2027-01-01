import type { Page } from "@playwright/test";

/** A page with more keys than this is only followed so far. */
const furthest = 250;

/** Marks every key that Tab should reach, and counts them. It runs in the page. */
function markKeys(): number {
  const keys =
    "a[href], button, input, select, textarea, summary, [tabindex='0']";
  const isOne = (key: HTMLElement) => {
    const { width, height } = key.getBoundingClientRect();
    return (
      key.tabIndex >= 0 &&
      // Of radio buttons it reaches one, and arrows the others.
      !key.matches(":disabled, [type=radio], [type=hidden], [type=file]") &&
      !key.closest("[inert], [aria-hidden=true]") &&
      key.checkVisibility({ visibilityProperty: true }) &&
      width > 1 &&
      height > 1
    );
  };
  const found = Array.from(document.querySelectorAll<HTMLElement>(keys));
  for (const key of found) key.removeAttribute("data-tab-key");
  const reachable = found.filter(isOne);
  for (const key of reachable) key.setAttribute("data-tab-key", "waiting");

  // The next Tab goes on from here, the top of the page.
  const top = document.createElement("span");
  top.tabIndex = -1;
  document.body.insertAdjacentElement("afterbegin", top);
  top.focus({ preventScroll: true });
  top.remove();
  return reachable.length;
}

/** What is to be said of the key that Tab came to. It runs in the page. */
async function keyInHand() {
  const key = document.activeElement;
  if (!(key instanceof HTMLElement || key instanceof SVGElement)) return;
  if (key === document.body) return;
  // What is in a frame is the page of someone else.
  if (key instanceof HTMLIFrameElement) return "elsewhere";
  const isBack = key.getAttribute("data-tab-key") === "reached";
  key.setAttribute("data-tab-key", "reached");

  const upTo = (element: Element | null, left: number): Element[] =>
    element && left > 0
      ? [element, ...upTo(element.parentElement, left - 1)]
      : [];
  const parts = [undefined, "::before", "::after"];
  const styleOf = (element: Element, part?: string) => {
    const style = getComputedStyle(element, part);
    return [
      style.outline,
      style.boxShadow,
      style.border,
      style.backgroundColor,
      style.color,
      style.textDecoration,
      style.opacity,
    ];
  };
  const look = () =>
    JSON.stringify([
      ...upTo(key, 5).flatMap((each) =>
        parts.map((part) => styleOf(each, part)),
      ),
      ...Array.from(key.children, (each) => styleOf(each)),
    ]);

  // A switch may be drawn by the label around it.
  const drawn = key.closest("label") ?? key;
  const shares = [0.1, 0.5, 0.9];
  const isInFront = () => {
    const { left, top, width, height } = drawn.getBoundingClientRect();
    return shares
      .flatMap((x) =>
        shares.map((y) =>
          document.elementFromPoint(left + width * x, top + height * y),
        ),
      )
      .some((spot) => spot && (drawn.contains(spot) || spot.contains(drawn)));
  };
  // A pointer may pass through what is only for the keyboard.
  const { pointerEvents } = key.style;
  key.style.pointerEvents = "auto";
  // The bubble of the key before goes a moment after that is left.
  const leaving = 500;
  if (!isInFront())
    await new Promise((resolve) => setTimeout(resolve, leaving));
  const isSeen = isInFront();
  key.style.pointerEvents = pointerEvents;

  const inHand = look();
  key.blur();
  const isMarked = inHand !== look();
  key.focus({ preventScroll: true });
  return { name: key.outerHTML.slice(0, 120), isBack, isSeen, isMarked };
}

const notReached = (page: Page) =>
  page
    .locator('[data-tab-key="waiting"]')
    .evaluateAll((keys) =>
      keys.map(
        (key) => `no way with a keyboard: ${key.outerHTML.slice(0, 120)}`,
      ),
    );

/**
 * Follows the Tab key through a page. It has to reach every key, get on from
 * each, and show where it is, with nothing in front of it (WCAG 2.1.1, 2.1.2,
 * 2.4.7 and 2.4.11).
 */
export async function faultsOfKeyboard(page: Page): Promise<string[]> {
  const count = await page.evaluate(markKeys);
  const faults: string[] = [];
  let last = "";
  // Some more, for what only shows once the keyboard is near.
  for (let step = 0; step < Math.min(count + 9, furthest); step++) {
    await page.keyboard.press("Tab");
    const key = await page.evaluate(keyInHand);
    // Past the last key it leaves the page.
    if (!key) break;
    if (key === "elsewhere") continue;
    if (key.isBack) {
      if (key.name === last) faults.push(`the keyboard is stuck: ${key.name}`);
      break;
    }
    if (!key.isSeen) faults.push(`behind something: ${key.name}`);
    if (!key.isMarked) faults.push(`in hand without a sign: ${key.name}`);
    last = key.name;
  }
  return count > furthest ? faults : [...faults, ...(await notReached(page))];
}
