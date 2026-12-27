import { expect, test } from "@playwright/test";
import { fixture, openFolder, photo, press, slider, versions } from "./folder";

const name = "_DSC0385.JPG";

test("the projects are in the language the browser asks for", async ({
  browser,
}) => {
  test.setTimeout(120_000);
  for (const [locale, lang, title, button] of [
    ["fr-FR", "fr", "Projets", "Nouveau projet"],
    ["ja-JP", "ja", "プロジェクト", "新規プロジェクト"],
    ["de-DE", "en", "Projects", "New project"],
  ] as const) {
    const context = await browser.newContext({ locale });
    const page = await context.newPage();
    // A new dev server may reload the page while it compiles the app.
    await expect(async () => {
      await page.goto("/projects");
      await expect(
        page.getByRole("heading", { name: title, exact: true }),
      ).toBeVisible({ timeout: 10_000 });
    }).toPass({ timeout: 60_000 });
    await expect(page.locator("html")).toHaveAttribute("lang", lang);
    await expect(page.getByRole("button", { name: button })).toBeVisible();
    await context.close();
  }
});

test("another language says the tools and the edits that were made", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await openFolder(page, [fixture(name)]);
  await press(page, "Exposure", "ArrowRight", 4);
  await expect(versions(page).first()).toContainText("Exposure 0.20");
  await page.getByRole("button", { name: "Add radial" }).click();
  await expect(versions(page).first()).toContainText("Add Radial 1");

  await page.getByRole("button", { name: "Language" }).click();
  await page.getByRole("menuitem", { name: "Français" }).click();
  const history = page
    .getByRole("list", { name: "Versions" })
    .getByRole("listitem");
  await expect(history.nth(0)).toContainText("Ajout de Radial 1");
  await expect(history.nth(1)).toContainText("Exposition 0,20");
  await expect(history.nth(2)).toContainText("Original");
  const step = page.getByRole("button", { name: "Radial 1", exact: true });
  await expect(step).toHaveAttribute("aria-pressed", "true");

  // What was chosen stays, and so does what was saved in English.
  await page.reload();
  await expect(photo(page, name)).toBeVisible({ timeout: 20_000 });
  await expect(history).toHaveCount(3);
  await expect(history.nth(1)).toContainText("Exposition 0,20");
});

test("the search finds a slider by its name, and sets it", async ({ page }) => {
  test.setTimeout(120_000);
  await openFolder(page, [fixture(name)]);
  await page.getByRole("button", { name: "Language" }).click();
  await page.getByRole("menuitem", { name: "日本語" }).click();
  await page.getByRole("button", { name: "検索" }).click();
  await page.getByRole("combobox").fill("露光量　０．５");
  await page.getByRole("option", { name: "露光量を0.50に" }).click();
  await expect(slider(page, "露光量")).toHaveAttribute("aria-valuenow", "0.5");
  await expect(
    page.getByRole("list", { name: "バージョン" }).getByRole("listitem").first(),
  ).toContainText("露光量 0.50");
});

test("the header has room for longer words, at any width", async ({ page }) => {
  test.setTimeout(120_000);
  await openFolder(page, [fixture(name)]);
  await page.getByRole("button", { name: "Language" }).click();
  await page.getByRole("menuitem", { name: "Français" }).click();
  const keys = page.getByRole("banner").locator("a, button");
  for (const width of [320, 768, 900, 1024, 1240, 1280, 1400]) {
    await page.setViewportSize({ width, height: 800 });
    // Each ends before the next one starts, and the last in the window.
    await expect
      .poll(() =>
        keys.evaluateAll((all) => {
          const places = all
            .filter((key) => key.checkVisibility())
            .map((key) => key.getBoundingClientRect())
            .sort((a, b) => a.left - b.left);
          return places.filter(
            ({ right }, i) => right > (places[i + 1]?.left ?? innerWidth) + 1,
          ).length;
        }),
      )
      .toBe(0);
  }
});

test("a sign-in that was called off says so, in the reader's language", async ({
  browser,
}) => {
  test.setTimeout(120_000);
  const context = await browser.newContext({ locale: "fr-FR" });
  const page = await context.newPage();
  // A new dev server may reload the page while it compiles the app.
  await expect(async () => {
    await page.goto("/api/studio/callback?error=access_denied&state=none");
    await expect(
      page.getByRole("heading", { level: 1, name: "Connexion annulée" }),
    ).toBeVisible({ timeout: 10_000 });
  }).toPass({ timeout: 60_000 });
  await expect(page).toHaveURL(/\/sign-in-failed\?error=access_denied$/);
  await context.close();
});
