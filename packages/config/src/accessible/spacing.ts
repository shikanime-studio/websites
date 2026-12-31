import type { Page } from "@playwright/test";

/** Letters, words and lines as far apart as WCAG 1.4.12 lets people set them. */
const apart = `
  * {
    letter-spacing: 0.12em !important;
    word-spacing: 0.16em !important;
    line-height: 1.5 !important;
  }
  p { margin-bottom: 2em !important; }
`;

/** Each text that its box cuts off. It runs in the page. */
function cutOff(): string[] {
  const cuts = (overflow: string, inside: number, all: number) =>
    ["hidden", "clip"].includes(overflow) && inside > 1 && all > inside + 2;
  const hasText = (element: Element) =>
    Array.from(element.childNodes).some(
      (node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim(),
    );
  return Array.from(document.body.querySelectorAll("*"))
    .filter((element) => {
      const { overflowX, overflowY, textOverflow } = getComputedStyle(element);
      const { clientWidth, clientHeight, scrollWidth, scrollHeight } = element;
      return (
        // Such a text ends in dots at any size.
        textOverflow !== "ellipsis" &&
        hasText(element) &&
        (cuts(overflowX, clientWidth, scrollWidth) ||
          cuts(overflowY, clientHeight, scrollHeight))
      );
    })
    .map((element) => `cut off: "${element.textContent.trim().slice(0, 40)}"`);
}

const isTooWide = () => {
  const { scrollWidth, clientWidth } = document.documentElement;
  return scrollWidth > clientWidth;
};

/** What no longer fits once someone spaces the text out to read it. */
export async function faultsOfSpacing(page: Page): Promise<string[]> {
  const before = await page.evaluate(cutOff);
  const style = await page.addStyleTag({ content: apart });
  const after = await page.evaluate(cutOff);
  const moves = await page.evaluate(isTooWide);
  await style.evaluate((element) => element.parentNode?.removeChild(element));
  return [
    ...after.filter((text) => !before.includes(text)),
    ...(moves ? ["it moves sideways once its text is spaced out"] : []),
  ];
}
