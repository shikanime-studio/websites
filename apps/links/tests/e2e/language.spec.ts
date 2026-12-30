import { expect, test } from "@playwright/test";

const TITLES = {
  en: "Smile",
  fr: "Sourire",
  ja: "笑顔",
};

test("the first page is in the language the browser asks for", async ({
  browser,
}) => {
  for (const [locale, lang, address] of [
    ["fr-CA", "fr", "/fr/shikanime/?from=mail#top"],
    ["ja-JP", "ja", "/ja/shikanime/?from=mail#top"],
    ["de-DE", "en", "/shikanime/?from=mail#top"],
  ] as const) {
    const context = await browser.newContext({ locale });
    const page = await context.newPage();
    await page.goto("/shikanime/?from=mail#top");
    await expect(page).toHaveURL(address);
    await expect(page.locator("html")).toHaveAttribute("lang", lang);
    await expect(
      page.getByRole("checkbox", { name: TITLES[lang] }),
    ).toBeVisible();
    await context.close();
  }
});

test("each address keeps its language, and names the others", async ({
  page,
}) => {
  // The browser asks for English, but the link is to the French page.
  await page.goto("/fr/shikanime/");
  await expect(page.locator("html")).toHaveAttribute("lang", "fr");
  const others = page.locator('link[rel="alternate"]');
  await expect(others).toHaveCount(4);
  await expect(page.locator('link[hreflang="ja"]')).toHaveAttribute(
    "href",
    "https://links.shikanime.studio/ja/shikanime/",
  );
});

test("a language that was chosen stays, and can be left again", async ({
  page,
}) => {
  await page.goto("/shikanime/", { waitUntil: "networkidle" });
  await page
    .getByRole("banner")
    .getByRole("button", { name: "Settings" })
    .click();
  await page.getByRole("link", { name: "Français" }).click();
  await expect(page).toHaveURL("/fr/shikanime/");

  await page.goto("/shikanime/");
  await expect(page).toHaveURL("/fr/shikanime/");

  await page.waitForLoadState("networkidle");
  await page
    .getByRole("banner")
    .getByRole("button", { name: "Réglages" })
    .click();
  await page.getByRole("link", { name: "English" }).click();
  await expect(page).toHaveURL("/shikanime/");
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
    page.getByRole("heading", { level: 1, name: /ポータルの.?調整ミス/ }),
  ).toBeVisible();
  await context.close();
});
