import type { Locator, Page } from "@playwright/test";
import { expect, test } from "@playwright/test";

const someWords = /\S/;
const Mark = "data-without-words";

/** Marks every key on screen that shows an icon and no words, and counts them. */
const findIcons = (page: Page) =>
  page.evaluate((mark) => {
    const hasWords = (key: Element) => {
      const texts = document.createTreeWalker(key, NodeFilter.SHOW_TEXT);
      const range = document.createRange();
      while (texts.nextNode()) {
        const { currentNode } = texts;
        if (!currentNode.textContent?.trim()) continue;
        range.selectNodeContents(currentNode);
        const { width } = range.getBoundingClientRect();
        // What is only read out is cut to a pixel, and closed is without size.
        const box = currentNode.parentElement?.getBoundingClientRect();
        if (width > 1 && (box?.width ?? 0) > 1) return true;
      }
      return false;
    };
    for (const old of Array.from(document.querySelectorAll(`[${mark}]`)))
      old.removeAttribute(mark);
    const keys = Array.from(
      document.querySelectorAll("a[href], button, [role='button']"),
    ).filter(
      (key) =>
        key.querySelector("svg") &&
        // A picture says what it is by itself, also one that can't be shown.
        !key.querySelector("img, canvas, [role='img'][aria-label]") &&
        key.checkVisibility({
          opacityProperty: true,
          visibilityProperty: true,
        }) &&
        !hasWords(key),
    );
    keys.forEach((key, index) => key.setAttribute(mark, String(index)));
    return keys.length;
  }, Mark);

/**
 * What a key is in that is moved by a transform. Some browsers put the bubble
 * where the key would be without it, though the one of the tests does not.
 */
const movedAround = (key: Locator) =>
  key.evaluate((element) => {
    const moved: string[] = [];
    let around = element.parentElement;
    while (around) {
      const { rotate, scale, transform, translate } = getComputedStyle(around);
      if ([rotate, scale, transform, translate].some((by) => by !== "none"))
        moved.push(around.outerHTML.slice(0, 300));
      around = around.parentElement;
    }
    return moved;
  });

/** Every icon without words says in a bubble what it does, under a mouse. */
export async function expectTooltips(page: Page) {
  const bubble = page.getByRole("tooltip").filter({ visible: true });
  // Pages arrive in parts, and a bubble needs the page's scripts.
  await expect(async () => {
    const count = await findIcons(page);
    expect(count).toBeGreaterThan(0);
    for (let index = 0; index < count; index++) {
      const key = page.locator(`[${Mark}="${String(index)}"]`);
      await page.mouse.move(0, 0);
      // Or the bubble of the key before would do for this one.
      await expect(bubble).toHaveCount(0, { timeout: 2000 });
      await key.hover({ force: true, timeout: 2000 });
      await expect(
        bubble,
        await key.evaluate((element) => element.outerHTML.slice(0, 300)),
      ).toHaveText(someWords, { timeout: 2000 });
      expect(await movedAround(key)).toEqual([]);
    }
  }).toPass({ timeout: 100_000 });
}

/** What the icons of every app have to do, on each of these pages. */
export function testIconTooltips(...addresses: readonly string[]) {
  for (const address of addresses) {
    test(`every icon says what it does: ${address}`, async ({ page }) => {
      // Half a second for each icon, and a list may have a hundred.
      test.setTimeout(120_000);
      await page.goto(address);
      await expectTooltips(page);
    });
  }

  test("the keyboard shows it too, and Escape puts it away", async ({
    page,
  }) => {
    await page.goto(addresses[0] ?? "/");
    const bubble = page.getByRole("tooltip").filter({ visible: true });
    // The first leads past the header, and the logo comes next.
    const logo = page.getByRole("banner").getByRole("link").nth(1);
    await expect(async () => {
      await logo.blur();
      await page.keyboard.press("Tab");
      await logo.focus();
      await expect(bubble).toHaveText(someWords, { timeout: 1000 });
    }).toPass();
    await page.keyboard.press("Escape");
    await expect(bubble).toHaveCount(0);
    await expect(logo).toBeFocused();
  });
}
