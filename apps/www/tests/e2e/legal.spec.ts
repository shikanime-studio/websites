import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { languages } from "@shikanime-studio/design/i18n/languages";
import {
  legalAddress,
  legalPages,
  legalPath,
} from "@shikanime-studio/design/legal";

const looseFrenchMark = / [:;?!»]|« /;
const settings = /^(?:Settings|Réglages|設定)$/;

/** What a text is made of, which is the same in every language. */
const outline = (page: Page) =>
  page.getByRole("article").evaluate((article) => ({
    parts: Array.from(article.children, ({ tagName }) => tagName),
    items: Array.from(
      article.querySelectorAll("ul"),
      (list) => list.children.length,
    ),
    bold: article.querySelectorAll("strong").length,
  }));

test("each legal page says as much in every language", async ({ page }) => {
  for (const name of legalPages) {
    await page.goto(legalPath(name, "en"));
    const model = await outline(page);
    expect(model.parts.length).toBeGreaterThan(5);
    for (const { code } of languages) {
      const response = await page.goto(legalPath(name, code));
      expect(response?.status()).toBe(200);
      await expect(page.locator("html")).toHaveAttribute("lang", code);
      expect(await outline(page), `${name} in ${code}`).toEqual(model);
      if (code === "fr") {
        const text = await page.getByRole("article").textContent();
        expect(text).not.toMatch(looseFrenchMark);
      }
    }
  }
});

test("no link in the legal pages leads nowhere", async ({ page, request }) => {
  test.slow();
  const own = new Map<string, Set<string>>();
  for (const { code } of languages) {
    for (const name of legalPages) {
      await page.goto(legalPath(name, code));
      const links = await page
        .getByRole("article")
        .getByRole("link")
        .evaluateAll((all) =>
          all
            .filter((link) => link instanceof HTMLAnchorElement)
            .map(({ href }) => href),
        );
      for (const link of links) {
        const { origin, pathname, hash } = new URL(link);
        if (origin !== new URL(page.url()).origin) continue;
        const places = own.get(pathname) ?? new Set();
        own.set(pathname, places.add(decodeURIComponent(hash.slice(1))));
      }
    }
  }
  expect(own.size).toBeGreaterThan(0);
  for (const [path, places] of own) {
    expect((await request.get(path)).status(), path).toBe(200);
    await page.goto(path);
    for (const place of places) {
      if (place === "") continue;
      await expect(page.locator(`[id="${place}"]`), path + place).toHaveCount(
        1,
      );
    }
  }
});

for (const { code } of languages) {
  test(`the front page and the settings lead to them: ${code}`, async ({
    page,
  }) => {
    const front = legalPath("terms", code).replace("legal/terms/", "");
    await page.goto(front);
    for (const name of legalPages) {
      const path = legalPath(name, code);
      await expect(page.locator(`#contact a[href="${path}"]`)).toBeVisible();
    }
    await page
      .getByRole("banner")
      .getByRole("button", { name: settings })
      .click();
    for (const name of legalPages) {
      await expect(
        page.locator(`#studio-settings a[href="${legalAddress(name, code)}"]`),
      ).toBeInViewport({ ratio: 1 });
    }

    await page.goto(legalPath("privacy", code));
    await page.locator('[data-section-link="contact"]').click({ force: true });
    await expect(page).toHaveURL(`${front}#contact`);
  });
}

test("the legal pages fit the narrowest phone", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  for (const { code } of languages) {
    for (const name of legalPages) {
      await page.goto(legalPath(name, code));
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
        `${name} in ${code}`,
      ).toBe(320);
    }
  }
});
