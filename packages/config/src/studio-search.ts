import type { Locator, Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { settingsKey } from "./settings-page";

const inNotifications = /section=notifications/;
const inGuide = /\/guide/;
const appsName = /: change app$/;
const searchName = /^(?:Search|Rechercher|検索)$/;

const searchWindow = (page: Page) =>
  page.getByRole("dialog", { name: searchName });

/** Where the words to look for are typed. */
export const searchField = (page: Page) =>
  searchWindow(page).getByRole("combobox");

/** What the search has found for what is typed. */
export const results = (page: Page) => searchWindow(page).getByRole("option");

/** Opens the search of any app by its keys, and types without choosing. */
export async function lookFor(page: Page, query: string) {
  const field = searchField(page);
  // Keys pressed before the page is alive do nothing.
  await expect(async () => {
    if (!(await field.isVisible())) await page.keyboard.press("Control+k");
    await expect(field).toBeVisible({ timeout: 1000 });
  }).toPass();
  await field.fill(query);
}

/** Finds something by its name, and goes to it. */
export async function goTo(page: Page, query: string, name: string | RegExp) {
  await lookFor(page, query);
  // What the app has may come from its server.
  await results(page).filter({ hasText: name }).first().click();
  await expect(searchWindow(page)).toHaveCount(0);
}

/** The line that shows where a found thing is. */
export const spotlight = (page: Page) => page.locator(".spotlight");

/** Whether that line is around this, give or take its own room. */
export const expectPointed = (
  page: Page,
  thing: Locator,
  state: "marked" | "chosen",
) =>
  expect
    .poll(async () => {
      const line = await page
        .locator(`.spotlight[data-state=${state}]`)
        .boundingBox({ timeout: 1000 })
        .catch(() => null);
      const box = await thing.boundingBox();
      if (!line || !box) return "nothing";
      const isAround =
        line.x <= box.x + 1 &&
        line.y <= box.y + 1 &&
        line.x + line.width >= box.x + box.width - 1 &&
        line.y + line.height >= box.y + box.height - 1;
      const isClose = line.height <= box.height + 60;
      return isAround && isClose ? "around" : "elsewhere";
    })
    .toBe("around");

/** What the search of every app has to do, from one of its pages. */
export function testStudioSearch(from: string) {
  test("the search finds the settings, and shows where they are", async ({
    page,
  }) => {
    await page.goto(from);
    await lookFor(page, "notifications");
    await expectPointed(page, settingsKey(page), "marked");
    await page.keyboard.press("Escape");
    await expect(spotlight(page)).toHaveCount(0);

    await goTo(page, "notifications", "Notifications");
    await expect(page).toHaveURL(inNotifications);
  });

  test("the search changes the theme and the language", async ({ page }) => {
    await page.goto(from);
    await goTo(page, "dark", "Dark");
    const html = page.locator("html");
    await expect(html).toHaveAttribute("data-theme", "dark");
    await goTo(page, "français", "Français");
    await expect(html).toHaveAttribute("lang", "fr");
  });

  for (const width of [320, 1280]) {
    test(`the search opens without a keyboard: ${String(width)}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 640 });
      await page.goto(from);
      const banner = page.getByRole("banner");
      const key = banner.getByRole("button", { name: searchName });
      const field = searchField(page);
      await expect(async () => {
        if (await field.isVisible()) return;
        // On a phone it is behind the app's name.
        if (!(await key.first().isVisible()))
          await banner
            .getByRole("button", { name: appsName })
            .click({ timeout: 1000 });
        await key.filter({ visible: true }).click({ timeout: 1000 });
        await expect(field).toBeVisible({ timeout: 1000 });
      }).toPass();
      await field.fill("guide");
      const found = results(page).first();
      await expect(found).toBeInViewport({ ratio: 1 });
      await found.click();
      await expect(page).toHaveURL(inGuide);
    });
  }
}
