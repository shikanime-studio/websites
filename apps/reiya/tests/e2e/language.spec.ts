import { expect, test } from "@playwright/test";

const TITLES = {
  en: "Find merch and artists⁠—without the algorithm.",
  fr: "Trouvez du merch et des artistes, sans algorithme.",
  ja: "アルゴリズムに頼らず、グッズとアーティストに出会おう。",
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

  await page.goto("/following?tab=artists", { waitUntil: "networkidle" });
  await expect(page.getByRole("tab", { name: "Artistes" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await expect(page.getByRole("button", { name: "Langue" })).toBeVisible();
  expect(errors).toEqual([]);
});
