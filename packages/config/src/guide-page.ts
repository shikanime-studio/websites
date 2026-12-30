import type { Page } from "@playwright/test";
import { readdirSync } from "node:fs";
import { expect, test } from "@playwright/test";
import * as fc from "fast-check";
import { generated } from "./generated";
import { expectFitForPhone, phone } from "./phone-page";
import { chooseInSettings } from "./settings-page";

/** Addresses of all pages in the folder `guide` of an app. */
const pagesIn = (folder: URL) =>
  readdirSync(folder)
    .filter((file) => file.endsWith(".md"))
    .map((file) => file.slice(0, -".md".length))
    .map((name) => (name === "index" ? "/guide" : `/guide/${name}`));

const [guide, start] = [/\/guide$/, /\/guide\/get-started$/];
const changesPage = /\/whats-new$/;
const startTitle = /^Get started/;
const somethingSaid = /\S/;

const whatsNew = [
  { language: "English", title: "What's new" },
  { language: "Français", title: "Nouveautés" },
  { language: "日本語", title: "新着情報" },
] as const;

const article = (page: Page) => page.getByRole("article");

/** The way to the guide, wherever the app has its pages. */
const tab = (page: Page) =>
  page
    .getByRole("navigation")
    .getByRole("link", { name: "Guide", exact: true })
    .filter({ visible: true })
    // Until its styles are there, a page shows those of a phone too.
    .first();

async function openFromTab(page: Page, from: string) {
  await page.goto(from);
  // A new dev server may load the page again while it compiles the next one.
  await expect(async () => {
    await tab(page).click();
    await expect(page).toHaveURL(guide, { timeout: 2000 });
  }).toPass();
  await expect(tab(page)).toHaveAttribute("aria-current", "page");
  await expect(article(page).getByRole("heading", { level: 1 })).toBeVisible();
}

/** What the guide of every app has to do, for someone who isn't signed in. */
export function testGuide(from: string, folder: URL) {
  const addresses = pagesIn(folder);

  test("the guide is a tab of the app, and starts with the first steps", async ({
    page,
  }) => {
    await openFromTab(page, from);
    if (!addresses.includes("/guide/get-started")) return;
    await expect(async () => {
      await article(page)
        .getByRole("link", { name: "Get started", exact: true })
        .first()
        .click();
      await expect(page).toHaveURL(start, { timeout: 2000 });
    }).toPass();
    await expect(
      article(page).getByRole("heading", { level: 1, name: startTitle }),
    ).toBeVisible();
    await page.goBack();
    await expect(page).toHaveURL(guide);
  });

  test("any page of the guide opens by its address, with its pictures", async ({
    page,
  }) => {
    await fc.assert(
      fc.asyncProperty(fc.constantFrom(...addresses), async (address) => {
        await page.goto(address);
        await expect(
          article(page).getByRole("heading", { level: 1 }),
        ).toBeVisible();
        for (const picture of await article(page).getByRole("img").all()) {
          await picture.scrollIntoViewIfNeeded();
          await expect(picture).not.toHaveJSProperty("naturalWidth", 0);
          await expect(picture).toHaveAttribute("alt", somethingSaid);
        }
      }),
      { numRuns: 4 },
    );
  });

  for (const { language, title } of whatsNew) {
    test(`the guide ends with what changed in the app: ${language}`, async ({
      page,
    }) => {
      await page.goto("/guide");
      await chooseInSettings(page, language);
      const heading = page.getByRole("heading", { level: 1, name: title });
      await expect(async () => {
        if (await heading.isVisible()) return;
        // Its key has the name of the page that is open.
        await page.getByRole("main").getByRole("button").first().click();
        await page.getByRole("menuitemradio").last().click({ timeout: 2000 });
        await expect(heading).toBeVisible({ timeout: 2000 });
      }).toPass();
      await expect(page).toHaveURL(changesPage);
      await expect(
        page.locator('nav a[href="/guide"][aria-current="page"]').first(),
      ).toBeAttached();

      // Every day says something, and the newest comes first.
      const days = page.getByRole("main").getByRole("region");
      const dates = await days
        .getByRole("time")
        .evaluateAll((times) =>
          times.map((time) => time.getAttribute("datetime")),
        );
      expect(dates.length).toBeGreaterThan(0);
      expect(dates).toEqual([...new Set(dates)].sort().reverse());
      for (const day of await days.all()) {
        await expect(day.getByRole("listitem")).not.toHaveCount(0);
      }
    });
  }

  test.describe("on a phone", () => {
    test.use(phone());

    test("the guide is under the thumb, and fits", async ({ page }) => {
      const width = await generated(
        "the width of a phone",
        fc.integer({ min: 320, max: 430 }),
      );
      await page.setViewportSize({ width, height: 760 });
      await openFromTab(page, from);
      await expect(tab(page)).toBeInViewport({ ratio: 1 });
      await page.goto(await generated("a page", fc.constantFrom(...addresses)));
      await expectFitForPhone(page);
    });
  });
}
