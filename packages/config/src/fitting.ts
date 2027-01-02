import type { Page } from "@playwright/test";
import { expect } from "@playwright/test";
import { languageCookieName } from "@shikanime-studio/design/i18n/cookie";
import { languages } from "@shikanime-studio/design/i18n/languages";

/**
 * The texts that are cut off, those of the boxes that something sticks out of,
 * and the buttons past the sides of the window that nothing scrolls to. It runs in the page, so it uses nothing from outside.
 */
function misfits(): string[] {
  const keys = "a[href], button, [role=button], [role=tab], [role=menuitem]";
  const isCut = (overflow: string) => ["hidden", "clip"].includes(overflow);
  const hasText = (element: Element) =>
    Array.from(element.childNodes).some(
      (node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim(),
    );
  const isBox = (
    element: Element,
    { borderLeftWidth, borderRightWidth }: CSSStyleDeclaration,
  ) =>
    element.matches(keys) ||
    [borderLeftWidth, borderRightWidth].every((line) => line !== "0px");
  const canScroll = (element: Element | null): boolean =>
    element !== null &&
    (["auto", "scroll"].includes(getComputedStyle(element).overflowX) ||
      canScroll(element.parentElement));
  const isOutside = (element: Element) => {
    const { left, right } = element.getBoundingClientRect();
    return left < -1 || right > document.documentElement.clientWidth + 1;
  };
  const isMisfit = (element: Element) => {
    const style = getComputedStyle(element);
    const { clientWidth, clientHeight, scrollWidth, scrollHeight } = element;
    // What only a screen reader gets is one pixel wide.
    if (style.display === "inline" || clientWidth <= 1) return false;
    if (!element.checkVisibility({ visibilityProperty: true })) return false;
    const isTooWide = scrollWidth > clientWidth + 1;
    const isTooHigh = scrollHeight > clientHeight + 2;
    const isCutOff =
      (isCut(style.overflowX) && isTooWide) ||
      (isCut(style.overflowY) && isTooHigh);
    if (element.matches(keys) && isOutside(element) && !canScroll(element)) {
      return true;
    }
    return (
      (hasText(element) && isCutOff) ||
      (isBox(element, style) && style.overflowX === "visible" && isTooWide)
    );
  };
  return Array.from(document.body.querySelectorAll("*"))
    .filter(isMisfit)
    .map((element) => element.textContent.trim() || element.outerHTML);
}

/** Checks that all there is to read on the page as it is now has room. */
export const expectFitting = (page: Page) =>
  expect
    // A new dev server may load the page again while it compiles.
    .poll(() => page.evaluate(misfits).catch(() => ["it is loading"]))
    .toEqual([]);

/**
 * Checks that the words of a page have room in every language. A name that
 * someone gave is the same in all of them, and may end in dots.
 */
export async function expectTranslationsFit(page: Page, address: string) {
  const cut = new Map<string, string[]>();
  for (const { code } of languages) {
    await page.goto(address);
    await page
      .context()
      .addCookies([{ name: languageCookieName, value: code, url: page.url() }]);
    await page.reload({ waitUntil: "networkidle" });
    await expect(page.getByRole("banner")).toBeVisible();
    cut.set(code, await page.evaluate(misfits));
  }
  const all = [...cut.values()];
  const isName = (text: string) => all.every((texts) => texts.includes(text));
  const faults = [...cut].flatMap(([language, texts]) =>
    texts.filter((text) => !isName(text)).map((text) => `${language}: ${text}`),
  );
  expect(faults).toEqual([]);
}
