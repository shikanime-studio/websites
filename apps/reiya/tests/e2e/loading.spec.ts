import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";

/** What is on the screen while the server takes its time. */

const FOUND = /Nothing matched|match(es)? across/;
const loading = (page: Page) => page.getByRole("status", { name: "Loading" });

/** Keeps every answer back until it is let go. */
async function hold(page: Page) {
  let letGo = () => {};
  const isLetGo = new Promise<void>((resolve) => {
    letGo = resolve;
  });
  await page.route("**/rpc**", async (route) => {
    await isLetGo;
    await route.continue();
  });
  return () => letGo();
}

test("a slow page shows its outline, under the same header", async ({
  page,
}) => {
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  const letGo = await hold(page);
  await page
    .getByRole("main")
    .getByRole("link", { name: "Explore", exact: true })
    .click();
  await expect(loading(page)).toBeVisible();
  await expect(page.getByRole("banner")).toBeVisible();
  await expect(page.getByText("Browse by category")).toBeHidden();

  letGo();
  await expect(page.getByRole("heading", { name: "Artists" })).toBeVisible();
  await expect(loading(page)).toHaveCount(0);
});

test("a search does not say that it found nothing before it has looked", async ({
  page,
}) => {
  const letGo = await hold(page);
  await page.goto("/explore?q=silk");
  await expect(loading(page)).toBeVisible();
  await expect(page.getByText(FOUND)).toHaveCount(0);

  letGo();
  await expect(page.getByText(FOUND)).toBeVisible();
  await expect(loading(page)).toHaveCount(0);
});

test("everything moves at one speed, and not at all when asked", async ({
  page,
}) => {
  const seconds = () =>
    page
      .getByRole("main")
      .getByRole("link", { name: "Stickers" })
      .evaluate((link) =>
        Number.parseFloat(getComputedStyle(link).transitionDuration),
      );
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  expect(await seconds()).toBe(0.125);
  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(await seconds()).toBeLessThan(0.001);
});
