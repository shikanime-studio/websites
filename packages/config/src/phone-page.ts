import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import * as fc from "fast-check";
import { generated } from "./generated";

/** The narrowest phone that is still around, and the widest. */
const narrowest = 320;
const widest = 430;

/** A phone of this width, with a finger and no pointer. */
export const phone = (width = 390) => ({
  viewport: { width, height: 760 },
  hasTouch: true,
  isMobile: true,
});

/**
 * What a page does wrong on a phone, each in words. It runs in the page, so it
 * uses nothing from outside.
 */
function faultsInPage(): string[] {
  const smallestText = 12;
  const smallestKey = 40;
  /** A checkbox and the like, which WCAG allows from here. */
  const smallestMark = 24;
  const keys =
    "a[href], button, [role=button], [role=tab], [role=radio], select, summary, input, textarea";
  const marks = "[type=checkbox], [type=radio], [role=switch]";
  const root = document.documentElement;

  const named = (element: Element) => {
    const name = element.getAttribute("aria-label") ?? element.textContent;
    return `${element.tagName.toLowerCase()} "${name.trim().slice(0, 40)}"`;
  };
  const isShown = (element: Element) => {
    const { width, height } = element.getBoundingClientRect();
    return (
      width > 1 &&
      height > 1 &&
      getComputedStyle(element).visibility !== "hidden" &&
      !element.closest("[inert], [aria-hidden=true]")
    );
  };
  const opacityOf = (element: Element | null): number =>
    element
      ? Number(getComputedStyle(element).opacity) *
        opacityOf(element.parentElement)
      : 1;
  /** A link inside of a sentence is as high as its line. */
  const isInSentence = (element: Element) =>
    getComputedStyle(element).display === "inline" &&
    element.parentElement?.textContent.trim() !== element.textContent.trim();
  /** The box with a line around it that a field, and what is in it, fills. */
  const fieldAround = (element: Element): Element => {
    let around: Element | null = element;
    for (let up = 0; around && up < 4; up++) {
      const isBox = Number.parseFloat(getComputedStyle(around).borderTopWidth);
      if (isBox > 0) return around;
      around = around.parentElement;
    }
    return element;
  };
  /** What a link lays over the row it is in. */
  const layerOver = (element: Element) => {
    const { height, position } = getComputedStyle(element, "::after");
    return position === "absolute" ? Number.parseFloat(height) || 0 : 0;
  };
  const heightOf = (element: Element) =>
    Math.max(
      layerOver(element),
      element.getBoundingClientRect().height,
      fieldAround(element).getBoundingClientRect().height,
    );

  /** Such as the title of a card, whose picture leads to the same page. */
  const isAlsoLarger = (element: Element) =>
    element instanceof HTMLAnchorElement &&
    Array.from(document.querySelectorAll("a")).some(
      (other) =>
        other.href === element.href &&
        other.getBoundingClientRect().height >= smallestKey,
    );

  const shown = Array.from(document.body.querySelectorAll("*")).filter(isShown);
  const faults: string[] = [];
  if (root.scrollWidth > root.clientWidth) {
    faults.push(`it moves sideways: ${String(root.scrollWidth)}px`);
  }
  for (const element of shown) {
    const hasText = Array.from(element.childNodes).some(
      (node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim(),
    );
    const size = Number.parseFloat(getComputedStyle(element).fontSize);
    // The initials that stand in for a picture are not there to be read.
    const isRead = hasText && element.textContent.trim().length > 2;
    if (isRead && size < smallestText) {
      faults.push(`too small to read: ${named(element)}, ${String(size)}px`);
    }
    if (!element.matches(keys) || isInSentence(element)) continue;
    if (isAlsoLarger(element)) continue;
    const isMark = element.matches(marks);
    const height = heightOf(element);
    // Half a pixel is lost to rounding.
    if (height < (isMark ? smallestMark : smallestKey) - 0.5) {
      faults.push(
        `too small to touch: ${named(element)}, ${String(Math.round(height))}px`,
      );
    }
    const canBePressed = getComputedStyle(element).pointerEvents !== "none";
    if (!element.matches("input") && canBePressed && opacityOf(element) === 0) {
      faults.push(`pressed without being seen: ${named(element)}`);
    }
  }
  return [...new Set(faults)];
}

/** Checks the page as it is now, once what it waits for is there. */
export const expectFitForPhone = (page: Page) =>
  expect
    .poll(
      // A new dev server may load the page again while it compiles.
      () => page.evaluate(faultsInPage).catch(() => ["it is loading"]),
      { timeout: 10_000 },
    )
    .toEqual([]);

/**
 * What the pages of every app have to do on a phone: stay within its width,
 * and be read and pressed without zooming.
 */
export function testOnPhones(addresses: readonly string[]) {
  for (const address of addresses) {
    test(`${address} fits a phone of any width`, async ({ page }) => {
      const between = await generated(
        "The width of the phone",
        fc.integer({ min: narrowest + 1, max: widest }),
      );
      for (const width of [narrowest, between]) {
        await page.setViewportSize({ width, height: 640 });
        await page.goto(address);
        await expect(page.getByRole("banner")).toBeVisible();
        await expectFitForPhone(page);
      }
    });
  }
}
