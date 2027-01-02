import { expect, test } from "@playwright/test";
import { expectFitting } from "@shikanime-studio/config/fitting";
import { chooseInNavbar } from "@shikanime-studio/config/settings-page";
import {
  addStep,
  changeStep,
  fixture,
  openFolder,
  photo,
  press,
  slider,
  takeLayout,
  versions,
} from "../testings/folder";

const name = "_DSC0385.JPG";

test("the projects are in the language the browser asks for", async ({
  browser,
}) => {
  for (const [locale, lang, title, button] of [
    ["fr-FR", "fr", "Projets", "Nouveau projet"],
    ["ja-JP", "ja", "プロジェクト", "新規プロジェクト"],
    ["de-DE", "en", "Projects", "New project"],
  ] as const) {
    const context = await browser.newContext({ locale });
    const page = await context.newPage();
    // A new dev server may reload the page while it compiles the app.
    await expect(async () => {
      await page.goto("/");
      await expect(
        page.getByRole("heading", { name: title, exact: true }),
      ).toBeVisible({ timeout: 10_000 });
    }).toPass({ timeout: 120_000 });
    await expect(page.locator("html")).toHaveAttribute("lang", lang);
    await expect(page.getByRole("button", { name: button })).toBeVisible();
    await context.close();
  }
});

test("another language says the tools and the edits that were made", async ({
  page,
}) => {
  await openFolder(page, [fixture(name)]);
  await press(page, "Exposure", "ArrowRight", 4);
  await expect(versions(page).first()).toContainText("Exposure 0.20");
  await addStep(page, "Radial gradient");
  await expect(versions(page).first()).toContainText("Add Radial 1");

  await chooseInNavbar(page, "Français");
  const history = page
    .getByRole("list", { name: "Versions", exact: true })
    .getByRole("listitem");
  await expect(history.nth(0)).toContainText("Ajout de Radial 1");
  await expect(history.nth(1)).toContainText("Exposition 0,20");
  await expect(history.nth(2)).toContainText("Original");
  const step = page.getByRole("button", { name: "Radial 1", exact: true });
  await expect(step).toHaveAttribute("aria-pressed", "true");

  // What was chosen stays, and so does what was saved in English.
  await page.reload();
  await expect(photo(page, name)).toBeVisible();
  await expect(history).toHaveCount(3);
  await expect(history.nth(1)).toContainText("Exposition 0,20");
});

test("the search finds a slider by its name, and sets it", async ({ page }) => {
  await openFolder(page, [fixture(name)]);
  await chooseInNavbar(page, "日本語");
  await page.getByRole("button", { name: "検索", exact: true }).click();
  // Wide letters, as a Japanese keyboard types them. autocorrect-disable
  await page.getByRole("dialog").getByRole("combobox").fill("露光量　０．５");
  await page.getByRole("option", { name: "露光量を0.50に" }).click();
  // autocorrect-enable
  await expect(slider(page, "露光量")).toHaveAttribute("aria-valuenow", "0.5");
  await expect(
    page
      .getByRole("list", { name: "バージョン" })
      .getByRole("listitem")
      .first(),
  ).toContainText("露光量 0.50");
});

test("the header has room for longer words, at any width", async ({ page }) => {
  await openFolder(page, [fixture(name)]);
  await chooseInNavbar(page, "Français");
  // The way past the header lies over it, out of sight until Tab reaches it.
  const keys = page.getByRole("banner").locator("a:not(.studio-skip), button");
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
    await page.goto("/sign-in-failed?error=access_denied");
    await expect(
      page.getByRole("heading", { level: 1, name: "Connexion annulée" }),
    ).toBeVisible({ timeout: 10_000 });
  }).toPass({ timeout: 60_000 });
  await expect(page).toHaveURL(/\/sign-in-failed\?error=access_denied$/);
  await context.close();
});

test("the header fits a computer beside a photo, in every language", async ({
  page,
}) => {
  await openFolder(page, [fixture(name)]);
  // It has the most keys of all pages.
  await takeLayout(page, "Choosing");
  for (const language of ["English", "Français", "日本語"]) {
    await page.setViewportSize({ width: 1280, height: 800 });
    await chooseInNavbar(page, language);
    // Where the user's place and the names of the tabs get wider.
    for (const width of [768, 900, 1240, 1440]) {
      await page.setViewportSize({ width, height: 800 });
      await expect
        .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
        .toBe(width);
      // Nor does it take the margin that every page keeps.
      const keys = await page.locator(".studio-header__actions").boundingBox();
      expect(keys!.x + keys!.width).toBeLessThanOrEqual(width - 24);
    }
  }
});

test("steps and tabs have room for longer words", async ({ page }) => {
  await openFolder(page, [fixture(name)]);
  await addStep(page, "Radial gradient");
  // Its empty branch is chosen, with a bin beside its words.
  await changeStep(page, "Split");
  const empty = (words: string) => page.getByRole("button", { name: words });
  await expect(empty("Empty branch")).toBeVisible();
  for (const [language, words] of [
    ["Français", "Branche vide"],
    ["日本語", "空のブランチ"],
  ] as const) {
    await chooseInNavbar(page, language);
    await expect(empty(words)).toBeVisible();
    await expectFitting(page);
  }
});
