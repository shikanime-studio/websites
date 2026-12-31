import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";

/** The links to other sites that nothing marks, by what they say. */
const unmarked = (page: Page) =>
  page.evaluate(() =>
    Array.from(document.querySelectorAll<HTMLAnchorElement>("main a[href]"))
      .filter(
        (link) =>
          link.protocol.startsWith("http") &&
          link.origin !== window.location.origin &&
          // What is written in Markdown has its marker from `parts.css`.
          getComputedStyle(link, "::after").maskImage === "none" &&
          !link.matches("[data-leaving]") &&
          !link.querySelector("[data-leaving]"),
      )
      .map((link) => `${link.textContent.trim()} (${link.href})`),
  );

/** Every link on the page that leaves the app says so. */
export async function expectLeavingMarked(page: Page) {
  await expect(page.locator("main").first()).toBeVisible();
  // The dev server may load the page again while it is being read.
  await expect(async () => {
    expect(await unmarked(page)).toEqual([]);
  }).toPass();
}

/** What the links of every app have to do, on each of these pages. */
export function testLeavingMarkers(...addresses: readonly string[]) {
  for (const address of addresses) {
    test(`every link that leaves the app says so: ${address}`, async ({
      page,
    }) => {
      await page.goto(address);
      await expectLeavingMarked(page);
    });
  }
}
