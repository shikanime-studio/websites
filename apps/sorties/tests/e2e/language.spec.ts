import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { person, whenAlive } from "./people";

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
    await page.getByRole("button", { name: "Language" }).click();
    await page.getByRole("menuitem", { name: "Français" }).click();
    await expect(title(page, TITLES.Français)).toBeVisible();
  }).toPass();
  await expect(page).toHaveTitle("Sorties — shootings et sorties entre amis");

  await page.reload();
  await whenAlive(page);
  await expect(title(page, TITLES.Français)).toBeVisible();
  await expect(page.getByRole("button", { name: "Langue" })).toBeVisible();
  await page.goto("/new");
  await expect(page.locator("html")).toHaveAttribute("lang", "fr");
  expect(errors).toEqual([]);
});

test("the pages that were in English only are translated", async ({
  browser,
}) => {
  const { page } = await person(browser, "Nao");
  await page.goto("/profile");
  await whenAlive(page);
  await page.getByRole("button", { name: "Language" }).click();
  await page.getByRole("menuitem", { name: "日本語" }).click();
  await expect(title(page, "あなたのページ")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "プロフィールを保存" }),
  ).toBeVisible();
});
