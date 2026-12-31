import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { languages } from "@shikanime-studio/design/i18n/languages";
import { legalPages, ownLegalPath } from "@shikanime-studio/design/legal";
import * as fc from "fast-check";
import { generated } from "./generated";
import { chooseInNavbar } from "./settings-page";

const article = (page: Page) => page.getByRole("article");
const title = (page: Page) => page.getByRole("heading", { level: 1 });

/** The legal pages, which every app that people sign in to has inside it. */
export function testLegalPages() {
  test("each legal page opens in the app, in every language", async ({
    page,
  }) => {
    test.slow();
    for (const name of legalPages) {
      const answer = await page.goto(ownLegalPath(name), {
        waitUntil: "networkidle",
      });
      expect(answer?.status()).toBe(200);
      const titles = new Set<string>();
      for (const { code, label } of languages) {
        // The page that is open turns into the other language.
        await chooseInNavbar(page, label);
        await expect(article(page)).toHaveAttribute("lang", code);
        titles.add((await title(page).textContent()) ?? "");
      }
      expect(titles.size, name).toBe(languages.length);
    }
  });

  test("one legal page leads to another without leaving the app", async ({
    page,
  }) => {
    const [from, to] = await generated(
      "two pages",
      fc.shuffledSubarray([...legalPages], { minLength: 2, maxLength: 2 }),
    );
    await page.goto(ownLegalPath(from!), { waitUntil: "networkidle" });
    // It is gone once the browser loads a page by itself.
    await page.evaluate(() => {
      document.documentElement.setAttribute("data-stays", "");
    });
    const before = (await title(page).textContent()) ?? "";
    await page
      .getByRole("navigation", { name: "Legal and privacy" })
      .locator(`a[href="${ownLegalPath(to!)}"]`)
      .click();
    await expect(page).toHaveURL(ownLegalPath(to!));
    await expect(title(page)).not.toHaveText(before);

    const inText = article(page)
      .locator(legalPages.map((name) => `a[href^="./${name}"]`).join(","))
      .first();
    if ((await inText.count()) > 0) {
      const { pathname } = new URL(
        await inText.evaluate((link) =>
          link instanceof HTMLAnchorElement ? link.href : "",
        ),
      );
      expect(legalPages.map(ownLegalPath)).toContain(pathname);
      await inText.click();
      await expect(page).toHaveURL((url) => url.pathname === pathname);
    }
    await expect(page.locator("html[data-stays]")).toHaveCount(1);
  });

  test("a legal page that there is not is not found", async ({ request }) => {
    const answer = await request.get("/legal/anything-else");
    expect(answer.status()).toBe(404);
  });
}
