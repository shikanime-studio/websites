import { expect, test } from "@playwright/test";
import { SampleId } from "./sample";

test("a link opens in the language the browser asks for", async ({
  browser,
}) => {
  for (const [locale, lang, ready, download] of [
    ["fr-FR", "fr", "5 fichiers prêts", /^Tout télécharger/],
    ["ja-JP", "ja", "5件のファイルを受け取れます", /^すべてダウンロード/],
    ["de-DE", "en", "5 files ready", /^Download all/],
  ] as const) {
    const context = await browser.newContext({ locale });
    const page = await context.newPage();
    // A new dev server may reload the page while it compiles the app.
    await expect(async () => {
      await page.goto(`/t/${SampleId}`);
      await expect(page.getByRole("heading", { name: ready })).toBeVisible({
        timeout: 10_000,
      });
    }).toPass({ timeout: 60_000 });
    await expect(page.locator("html")).toHaveAttribute("lang", lang);
    await expect(page.getByRole("link", { name: download })).toBeVisible();
    await context.close();
  }
});

test("a language that was chosen stays, also around a preview", async ({
  page,
}) => {
  await expect(async () => {
    await page.goto(`/t/${SampleId}`);
    await expect(page.getByText("5 files ready")).toBeVisible({
      timeout: 10_000,
    });
  }).toPass({ timeout: 60_000 });
  await page.getByRole("button", { name: "Language" }).click();
  await page.getByRole("menuitem", { name: "Français" }).click();
  await page.reload();
  await page.getByRole("button", { name: "Aperçu de photo.jpg" }).click();
  await expect(
    page.getByRole("button", { name: "Fermer l'aperçu" }),
  ).toBeVisible();
});
