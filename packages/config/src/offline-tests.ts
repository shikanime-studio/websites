import type { BrowserContext, Page } from "@playwright/test";
import { expect, test } from "@playwright/test";

/** Opens a page, and waits until the app can do without a connection. */
export async function visit(page: Page, path = "/"): Promise<void> {
  await page.goto(path);
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
}

/** Cuts the connection, for the pages of the app and for its worker. */
export async function goOffline(context: BrowserContext): Promise<void> {
  await context.setOffline(true);
}

/** What someone sees at each address when there is no connection. */
export function opensOffline(
  pages: Readonly<Record<string, string | RegExp>>,
  /** The first page they open, with a connection. */
  first = "/",
): void {
  for (const [path, title] of Object.entries(pages)) {
    test(`${path} opens without a connection, once the app was opened`, async ({
      context,
      page,
    }) => {
      await visit(page, first);
      await goOffline(context);
      // In a new tab: nothing is left of the first page.
      const tab = await context.newPage();
      await tab.goto(path);
      await expect(
        tab.getByRole("heading", { name: title }).first(),
      ).toBeVisible();
    });
  }
}

/** A toast says that there is no connection, for as long as there is none. */
export function saysWhenOffline(path = "/"): void {
  for (const width of [320, 1280]) {
    test(`a window of ${String(width)} says that the connection is gone`, async ({
      context,
      page,
    }) => {
      await page.setViewportSize({ width, height: 800 });
      await visit(page, path);
      const toast = page.locator("[data-toast-id]", {
        hasText: "No connection.",
      });
      await expect(toast).toHaveCount(0);
      await goOffline(context);
      await expect(toast).toBeInViewport({ ratio: 1 });
      // It keeps clear of the ways around the app.
      const box = await toast.boundingBox();
      const bars = page.locator(".studio-header, .studio-tabs:visible");
      for (const bar of await bars.all()) {
        const other = await bar.boundingBox();
        if (!box || !other) throw new Error("Something is not on the screen.");
        expect(
          box.y >= other.y + other.height || box.y + box.height <= other.y,
        ).toBe(true);
      }
      await context.setOffline(false);
      await expect(toast).toHaveCount(0, { timeout: 2000 });
    });
  }
}
