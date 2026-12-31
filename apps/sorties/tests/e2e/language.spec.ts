import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { chooseInNavbar } from "@shikanime-studio/config/settings-page";
import { whenAlive } from "@shikanime-studio/config/when-alive";
import { makeQuickly, person } from "../testings/people";

const TITLES = {
  English: "A date everyone has free.",
  Français: "Une date libre pour tout le monde.",
  日本語: "みんなが空いている日。",
};

const title = (page: Page, name: string) =>
  page.getByRole("heading", { level: 1, name });

test("the first page is in the language the browser asks for", async ({
  browser,
}) => {
  for (const [locale, lang, name] of [
    ["fr-CA", "fr", TITLES.Français],
    ["ja-JP", "ja", TITLES.日本語],
    ["de-DE", "en", TITLES.English],
  ] as const) {
    // Without scripts, only what the server wrote is on the page.
    const context = await browser.newContext({
      locale,
      javaScriptEnabled: false,
    });
    const page = await context.newPage();
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("lang", lang);
    await expect(title(page, name)).toBeVisible();
    await context.close();
  }
});

test("a language that was chosen stays, on every page and after a refresh", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (/hydrat|missing key/i.test(message.text())) errors.push(message.text());
  });
  // The first visit after the server starts can load the page twice, while it
  // still prepares the scripts.
  await expect(async () => {
    await page.context().clearCookies();
    await page.goto("/");
    await whenAlive(page);
    await chooseInNavbar(page, "Français");
    await expect(title(page, TITLES.Français)).toBeVisible();
  }).toPass();
  await expect(page).toHaveTitle("Sorties — sortir, ensemble");

  await page.reload();
  await whenAlive(page);
  await expect(title(page, TITLES.Français)).toBeVisible();
  await expect(page.getByRole("button", { name: "Réglages" })).toBeVisible();
  await page.goto("/settings");
  await expect(page.locator("html")).toHaveAttribute("lang", "fr");
  expect(errors).toEqual([]);
});

test("the page of a sortie is translated too", async ({ browser }) => {
  const { page } = await person(browser, "Nao");
  await makeQuickly(page, "Lanterns");
  await chooseInNavbar(page, "日本語");
  await expect(page.getByRole("region", { name: "ファイル" })).toBeVisible();
  await expect(page.getByRole("region", { name: "リンク" })).toBeVisible();
});
