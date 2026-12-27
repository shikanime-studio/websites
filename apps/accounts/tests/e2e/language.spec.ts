import { expect } from "@playwright/test";
import { leaveGoogleOut, test } from "./without-google";

const TITLES = {
  en: "One account for all our apps.",
  fr: "Un seul compte pour toutes nos apps.",
  ja: "すべてのアプリを、ひとつのアカウントで。",
};

test("the first page is in the language the browser asks for", async ({
  browser,
}) => {
  for (const [locale, lang] of [
    ["fr-CA", "fr"],
    ["ja-JP", "ja"],
    ["de-DE", "en"],
  ] as const) {
    // Without scripts, only what the server wrote is on the page.
    const context = await browser.newContext({
      locale,
      javaScriptEnabled: false,
    });
    await leaveGoogleOut(context);
    const page = await context.newPage();
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("lang", lang);
    await expect(
      page.getByRole("heading", { level: 1, name: TITLES[lang] }),
    ).toBeVisible();
    await context.close();
  }
});

test("a language that was chosen stays on the next pages", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (/hydrat|missing key/i.test(message.text())) errors.push(message.text());
  });
  await page.goto("/", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Language" }).click();
  await page.getByRole("menuitem", { name: "Français" }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: TITLES.fr }),
  ).toBeVisible();

  await page.goto("/login", { waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { name: "Bon retour" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Langue" })).toBeVisible();
  expect(errors).toEqual([]);
});
