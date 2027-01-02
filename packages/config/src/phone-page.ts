import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import * as fc from "fast-check";
import { testAccessible } from "./accessible-page";
import { expectTranslationsFit } from "./fitting";
import { generated } from "./generated";
import { expectSteady } from "./steady-page";

/** The narrowest phone that is still around, and the widest. */
const narrowest = 320;
/** That of most Android phones. */
const usual = 360;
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
    const isUnseen = opacityOf(element) === 0;
    const canBePressed = getComputedStyle(element).pointerEvents !== "none";
    // It is there for the keyboard, and shows itself once that is on it.
    if (isUnseen && !canBePressed) continue;
    const isMark = element.matches(marks);
    const height = heightOf(element);
    // Half a pixel is lost to rounding.
    if (height < (isMark ? smallestMark : smallestKey) - 0.5) {
      faults.push(
        `too small to touch: ${named(element)}, ${String(Math.round(height))}px`,
      );
    }
    if (!element.matches("input") && isUnseen) {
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

/** A window whose margins show the grid. */
const wide = fc.integer({ min: 1500, max: 2560 });

/**
 * What a page writes over the lines of its background, which are only drawn
 * beside its column. It runs in the page, so it uses nothing from outside.
 */
function textOverLines(): string[] {
  const lengthOf = (name: string) => {
    const probe = document.createElement("div");
    probe.style.cssText = `position:absolute;width:${name}`;
    document.body.insertAdjacentElement("beforeend", probe);
    const { width } = probe.getBoundingClientRect();
    probe.remove();
    return width;
  };
  const column = lengthOf("var(--studio-sheet, var(--studio-page))");
  const middle = document.documentElement.clientWidth / 2;
  /** A bar or a panel hides the lines behind it. */
  const isCovered = (element: Element | null): boolean =>
    element !== null &&
    !element.matches(".studio-frame, .studio-blueprint, body") &&
    (getComputedStyle(element).backgroundColor !== "rgba(0, 0, 0, 0)" ||
      isCovered(element.parentElement));
  /** Where an element shows, without what a box around it cuts off. */
  const seenOf = (
    element: Element | null,
    { left, right }: { left: number; right: number },
  ): { left: number; right: number } => {
    if (!element) return { left, right };
    const box = element.getBoundingClientRect();
    const cuts = getComputedStyle(element).overflowX !== "visible";
    return seenOf(element.parentElement, {
      left: cuts ? Math.max(left, box.left) : left,
      right: cuts ? Math.min(right, box.right) : right,
    });
  };

  const faults: string[] = [];
  const texts = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (texts.nextNode()) {
    const { currentNode: text } = texts;
    const element = text.parentElement;
    if (!element?.checkVisibility() || !text.textContent?.trim()) continue;
    const range = document.createRange();
    range.selectNodeContents(text);
    const { left, right } = seenOf(element, range.getBoundingClientRect());
    // What only a screen reader gets is one pixel wide.
    if (right - left <= 1 || isCovered(element)) continue;
    // Half a pixel is lost to rounding.
    const reach = Math.max(middle - left, right - middle);
    if (reach > column / 2 + 0.5) {
      faults.push(text.textContent.trim().slice(0, 40));
    }
  }
  return faults;
}

/** What is under the thumb, and where: each name with its left edge. */
export const tabsOf = (page: Page) =>
  page
    .locator("nav.studio-tabs > *")
    .evaluateAll((tabs) =>
      tabs.map(
        (tab) =>
          `${tab.textContent.trim()} at ${tab.getBoundingClientRect().x.toFixed(0)}`,
      ),
    );

/**
 * The links of the header and the keys in its corner, each with its place. An
 * app's own keys between them may be others from page to page.
 */
const navbarOf = (page: Page) =>
  page.getByRole("banner").evaluate((header) => {
    const places = (selector: string) =>
      Array.from(header.querySelectorAll(selector))
        .filter((key) => key.checkVisibility())
        .map((key) => {
          // What a key opens is called the same in every language.
          const name =
            key.getAttribute("popovertarget") ??
            key.getAttribute("aria-label") ??
            key.textContent;
          return `${name.trim()} at ${key.getBoundingClientRect().x.toFixed(0)}`;
        });
    return [
      ...places(".studio-brand__home, .studio-header__links > *"),
      ...places(".studio-news__key, .studio-settings-key"),
    ];
  });

/** Checks that the header is the same wherever each of these leads. */
export async function expectSameNavbar(
  page: Page,
  ways: readonly (() => Promise<unknown>)[],
) {
  let first: string[] | undefined;
  for (const go of ways) {
    await go();
    await expect(page.getByRole("banner")).toBeVisible();
    first ??= await navbarOf(page);
    expect(first.length).toBeGreaterThan(0);
    // Who is signed in is known a moment after the page.
    await expect.poll(() => navbarOf(page)).toEqual(first);
  }
}

/**
 * What the pages of every app have to do on a phone: stay within its width, be
 * read and pressed without zooming, stay where it is while it loads, and keep the
 * same pages under the thumb. In a wide window, where the grid shows, they keep
 * their text off its lines. On both, they are there for everyone.
 */
export function testOnPhones(addresses: readonly string[]) {
  testAccessible(addresses);

  for (const address of addresses) {
    test(`${address} fits a phone of any width`, async ({ page }) => {
      const between = await generated(
        "The width of the phone",
        fc.integer({ min: narrowest + 1, max: widest }),
      );
      for (const width of [narrowest, usual, between]) {
        await page.setViewportSize({ width, height: 640 });
        await page.goto(address);
        await expect(page.getByRole("banner")).toBeVisible();
        await expectFitForPhone(page);
      }
    });

    test(`${address} has room for every language`, async ({ page }) => {
      await page.setViewportSize({ width: narrowest, height: 640 });
      await expectTranslationsFit(page, address);
    });

    test(`${address} stays where it is while it loads`, async ({ page }) => {
      await expectSteady(page, [address]);
    });

    test(`${address} keeps its text off the grid`, async ({ page }) => {
      const width = await generated("The width of the window", wide);
      await page.setViewportSize({ width, height: 900 });
      await page.goto(address);
      await expect(page.getByRole("banner")).toBeVisible();
      await expect
        .poll(() => page.evaluate(textOverLines).catch(() => ["loading"]), {
          timeout: 10_000,
        })
        .toEqual([]);
    });
  }

  for (const width of [narrowest, 800, 1280]) {
    test(`the header is the same on every page: ${String(width)}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 800 });
      const ways = addresses.map((address) => () => page.goto(address));
      const guide = page.locator('.studio-header__links a[href="/guide"]');
      await expectSameNavbar(page, [
        ...ways,
        async () => {
          if (await guide.isVisible()) await page.goto("/guide");
        },
      ]);
    });
  }

  // Where an app has no such bar, it has none on any page.
  test("the same pages are under the thumb on every page", async ({ page }) => {
    await page.setViewportSize({ width: narrowest, height: 640 });
    const tabs: string[][] = [];
    for (const address of addresses) {
      await page.goto(address);
      await expect(page.getByRole("banner")).toBeVisible();
      tabs.push(await tabsOf(page));
    }
    for (const each of tabs) expect(each).toEqual(tabs[0]);
    // Only what people open often: the guide is behind the app's name.
    await expect(page.locator('nav.studio-tabs a[href="/guide"]')).toHaveCount(
      0,
    );
  });
}
