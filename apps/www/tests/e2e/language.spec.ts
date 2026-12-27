import { expect, test } from "@playwright/test";

const TITLES = {
  en: "life fun again",
  fr: "Redonnons du fun",
  ja: "人生を楽しもう",
};

test("the first page is in the language the browser asks for", async ({
  browser,
}) => {
  for (const [locale, lang, address] of [
    ["fr-CA", "fr", "/fr/?from=mail#contact"],
    ["ja-JP", "ja", "/ja/?from=mail#contact"],
    ["de-DE", "en", "/?from=mail#contact"],
  ] as const) {
    const context = await browser.newContext({ locale });
    const page = await context.newPage();
    await page.goto("/?from=mail#contact");
    await expect(page).toHaveURL(address);
    await expect(page.locator("html")).toHaveAttribute("lang", lang);
    await expect(
      page.getByRole("heading", { level: 1, name: TITLES[lang] }),
    ).toBeVisible();
    await context.close();
  }
});

test("each address keeps its language, and names the others", async ({
  page,
}) => {
  // The browser asks for English, but the link is to the French page.
  await page.goto("/fr/");
  await expect(page.locator("html")).toHaveAttribute("lang", "fr");
  const others = page.locator('link[rel="alternate"]');
  await expect(others).toHaveCount(4);
  await expect(page.locator('link[hreflang="ja"]')).toHaveAttribute(
    "href",
    "https://shikanime.studio/ja/",
  );
});

test("a language that was chosen stays, and can be left again", async ({
  page,
}) => {
  await page.goto("/", { waitUntil: "networkidle" });
  await page
    .getByRole("banner")
    .getByRole("button", { name: "Settings" })
    .click();
  await page.getByRole("link", { name: "Français" }).click();
  await expect(page).toHaveURL("/fr/");

  await page.goto("/");
  await expect(page).toHaveURL("/fr/");

  await page.waitForLoadState("networkidle");
  await page
    .getByRole("banner")
    .getByRole("button", { name: "Réglages" })
    .click();
  await page.getByRole("link", { name: "English" }).click();
  await expect(page).toHaveURL("/");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
});

test("a page that does not exist says so in the reader's language", async ({
  browser,
}) => {
  const context = await browser.newContext({ locale: "ja-JP" });
  const page = await context.newPage();
  const response = await page.goto("/nowhere");
  expect(response?.status()).toBe(404);
  await expect(page.locator("html")).toHaveAttribute("lang", "ja");
  await expect(
    page.getByRole("heading", { level: 1, name: "アニメのサブクエスト" }),
  ).toBeVisible();
  await context.close();
});
