import { expect, test } from "@playwright/test";
import { chooseInNavbar } from "@shikanime-studio/config/settings-page";

test("the first page is in the language the browser asks for", async ({
  browser,
}) => {
  for (const [locale, lang, address] of [
    ["fr-CA", "fr", "/fr/"],
    ["ja-JP", "ja", "/ja/"],
    ["de-DE", "en", "/"],
  ] as const) {
    const context = await browser.newContext({ locale });
    const page = await context.newPage();
    await page.goto("/");
    await expect(page).toHaveURL(address);
    await expect(page.locator("html")).toHaveAttribute("lang", lang);
    await context.close();
  }
});

test("each page names the others", async ({ page }) => {
  await page.goto("/fr/");
  await expect(page.locator('link[rel="alternate"][hreflang]')).toHaveCount(4);
  await expect(page.locator('link[hreflang="ja"]')).toHaveAttribute(
    "href",
    "https://hakurei.shikanime.studio/ja/",
  );
});

test("a language that was chosen stays, and can be left again", async ({
  page,
}) => {
  await page.goto("/", { waitUntil: "networkidle" });
  await chooseInNavbar(page, "Français");
  await expect(page).toHaveURL("/fr/");
  await page.goto("/");
  await expect(page).toHaveURL("/fr/");
  await page.waitForLoadState("networkidle");
  await chooseInNavbar(page, "English");
  await expect(page).toHaveURL("/");
});
