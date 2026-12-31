import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { faultsOfText } from "./accessible/faint-text";
import { faultsOfKeyboard } from "./accessible/keyboard";
import { faultsOfMotion } from "./accessible/motion";
import { faultsByRules } from "./accessible/rules";
import { faultsOfSpacing } from "./accessible/spacing";
import { whenAlive } from "./testings/when-alive";

const someWords = /\S/;
const themes = ["light", "dark"] as const;

type Check = (page: Page) => Promise<string[]>;

/** One check after the other: they press keys and change styles. */
async function faultsOf(page: Page, checks: readonly Check[]) {
  const faults: string[] = [];
  for (const check of checks) faults.push(...(await check(page)));
  return faults;
}

/** Waits until none of the checks finds a fault, and lists what is left. */
const expectNone = (page: Page, message: string, ...checks: Check[]) =>
  expect
    .poll(
      // A new dev server may load the page again while it compiles.
      () => faultsOf(page, checks).catch(() => ["it is loading"]),
      { message, timeout: 30_000 },
    )
    .toEqual([]);

/**
 * What everyone needs of a page, in light and in dark: names, roles and text
 * that is strong enough to read. It checks the page as it is now, so it also
 * serves for a window that is open.
 */
export async function expectAccessible(page: Page) {
  for (const colorScheme of themes) {
    await page.emulateMedia({ colorScheme });
    await expectNone(page, `in ${colorScheme}`, faultsByRules, faultsOfText);
  }
  await page.emulateMedia({ colorScheme: null });
}

/** Whether the page can be used without a mouse, from its first key to its last. */
export async function expectKeyboard(page: Page) {
  // Or it still scrolls to a key when that is looked at.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expectNone(page, "with a keyboard", faultsOfKeyboard);
  await page.emulateMedia({ reducedMotion: null });
}

/**
 * What European law asks of these pages, as far as a program can tell. What it
 * can't is on Docs' page about accessibility.
 */
export function testAccessible(addresses: readonly string[]) {
  for (const address of addresses) {
    test(`${address} is there for everyone`, async ({ page }) => {
      test.slow();
      await page.goto(address);
      await expect(page.getByRole("banner")).toBeVisible();
      await expectAccessible(page);
      await expectNone(page, "at rest", faultsOfMotion);
      await expectNone(page, "spaced out", faultsOfSpacing);
      await page.setViewportSize({ width: 1280, height: 800 });
      await expectAccessible(page);
      await expectKeyboard(page);
    });
  }

  test("the first key leads past the header", async ({ page }) => {
    const inHand = page.locator(":focus");
    const header = page.getByRole("banner").locator(":focus");
    // A new dev server may load the page again while it compiles.
    await expect(async () => {
      await page.goto(addresses[0] ?? "/");
      await whenAlive(page);
      await page.keyboard.press("Tab");
      await expect(inHand).toHaveAttribute("href", "#page", { timeout: 1000 });
      await expect(inHand).toBeInViewport();
      await page.keyboard.press("Enter");
      await page.keyboard.press("Tab");
      await expect(inHand).toHaveCount(1, { timeout: 1000 });
      await expect(header).toHaveCount(0);
    }).toPass();
  });

  test("each page has a title of its own", async ({ page }) => {
    const pages = new Map<string, string>();
    for (const address of addresses) {
      await page.goto(address);
      const { pathname } = new URL(page.url());
      // Some names are known a moment after the page.
      await expect
        .poll(async () => pages.get(await page.title()) ?? pathname)
        .toBe(pathname);
      await expect(page).toHaveTitle(someWords);
      pages.set(await page.title(), pathname);
    }
  });
}
