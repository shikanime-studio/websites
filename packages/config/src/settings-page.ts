import type { Locator, Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { languages } from "@shikanime-studio/design/i18n/languages";
import { legalAddress, legalPages } from "@shikanime-studio/design/legal";
import { measuringCookieName } from "@shikanime-studio/design/measuring/answer";
import { testOwnLogo } from "./own-logo";
import { testReportedFailure } from "./reported-failure";

const settingsName = /^(?:Settings|Réglages|設定)$/;
const mismatch = /hydrat/i;
const inSection = /section=/;

/** The key in the header of every app that leads to its settings. */
export const settingsKey = (page: Page) =>
  page.getByRole("banner").getByRole("link", { name: settingsName });

/** An entry in the list of the settings, by its id, in any language. */
export const settingsSection = (page: Page, id: string) =>
  page
    .getByRole("navigation", { name: settingsName })
    .locator(`a[href*="section=${id}"]`);

/** Opens one section, from the list that a phone shows first. */
export async function openSection(page: Page, id: string) {
  const isOpen = new RegExp(`[?&]section=${id}(?:&|$)`);
  // A press while one page still turns into the next one goes nowhere.
  await expect(async () => {
    if (!isOpen.test(page.url()))
      await settingsSection(page, id).click({ timeout: 2000 });
    await expect(page).toHaveURL(isOpen, { timeout: 2000 });
  }).toPass();
}

/**
 * Chooses something that all apps share, such as a language by its own name, on
 * the settings page. Then goes back to where it was.
 */
export async function chooseInSettings(page: Page, name: string) {
  const before = page.url();
  // A dev server that just started may load the page again over a press.
  await expect(async () => {
    if (page.url() === before) await settingsKey(page).click();
    await expect(settingsSection(page, "general")).toBeVisible({
      timeout: 5000,
    });
  }).toPass();
  await openSection(page, "general");
  const choice = page.getByRole("radio", { name, exact: true });
  // A press before the page's scripts run changes nothing.
  await expect(async () => {
    await choice.click();
    await expect(choice).toBeChecked({ timeout: 1000 });
  }).toPass();
  // Over the list, to where it was.
  await page.goBack();
  await expect(page).not.toHaveURL(inSection);
  await expect(
    page.getByRole("navigation", { name: settingsName }),
  ).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(before);
}

const inLanguages = [
  { language: "English", lang: "en", title: "Settings" },
  { language: "Français", lang: "fr", title: "Réglages" },
  { language: "日本語", lang: "ja", title: "設定" },
] as const;

/** The nearest page above, on the line under the header. */
const pageAbove = (page: Page) =>
  page
    .getByRole("navigation", { name: "Where this page is" })
    .getByRole("link")
    .last();

/** What the settings of every app have to do, from one of its pages. */
export function testSharedSettings(
  from: string,
  { wayOut = pageAbove }: { wayOut?: (page: Page) => Locator } = {},
) {
  for (const { language, lang, title } of inLanguages) {
    test(`the settings turn the app to ${language}, for good`, async ({
      page,
    }) => {
      await page.goto(from);
      await chooseInSettings(page, language);
      await expect(page.locator("html")).toHaveAttribute("lang", lang);
      await page.reload();
      await settingsKey(page).click();
      await expect(
        page.getByRole("heading", { level: 1, name: title }),
      ).toBeVisible();
    });
  }

  for (const [name, theme] of [
    ["Light", "light"],
    ["Dark", "dark"],
  ] as const) {
    test(`the ${name} theme is there from the first paint`, async ({
      page,
      browser,
      baseURL,
    }) => {
      const errors: string[] = [];
      page.on("console", (message) => {
        if (mismatch.test(message.text())) errors.push(message.text());
      });
      await page.emulateMedia({
        colorScheme: theme === "light" ? "dark" : "light",
      });
      await page.goto(from);
      const html = page.locator("html");
      await expect(html).not.toHaveAttribute("data-theme");
      await chooseInSettings(page, name);
      await expect(html).toHaveAttribute("data-theme", theme);
      await page.reload();
      await expect(settingsKey(page)).toBeVisible();
      await expect(html).toHaveAttribute("data-theme", theme);
      expect(errors).toEqual([]);

      // Without scripts, only what the server wrote is on the page.
      const still = await browser.newContext({
        baseURL: baseURL!,
        javaScriptEnabled: false,
        storageState: await page.context().storageState(),
      });
      const written = await still.newPage();
      await written.goto(from);
      await expect(written.locator("html")).toHaveAttribute(
        "data-theme",
        theme,
      );
      await still.close();

      await chooseInSettings(page, "System");
      await expect(html).not.toHaveAttribute("data-theme");
    });
  }

  testOwnLogo(from);

  testReportedFailure(from);

  for (const width of [1280, 800, 320]) {
    test(`the bell, the settings and the way in are in the corner: ${width}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 640 });
      await page.goto(from);
      const banner = page.getByRole("banner");
      const bell = banner.getByRole("button", { name: "Notifications" });
      const signIn = banner
        .getByRole("button", { name: "Sign in" })
        .or(banner.getByRole("link", { name: "Sign in" }));
      await expect(signIn).toBeVisible();
      let end = 0;
      for (const key of [bell, settingsKey(page), signIn]) {
        await expect(key).toBeInViewport({ ratio: 1 });
        const { x, width } = (await key.boundingBox())!;
        expect(x).toBeGreaterThanOrEqual(end);
        end = x + width;
      }

      const news = page.getByRole("dialog", { name: "Notifications" });
      await expect(async () => {
        await bell.click();
        await expect(news).toBeVisible({ timeout: 1000 });
      }).toPass();
      await expect(news).toContainText("Sign in to see the news of every app");
    });
  }

  test("the navbar or the line under it leads out of the settings", async ({
    page,
  }) => {
    await page.goto(from);
    await settingsKey(page).click();
    await expect(
      page.getByRole("heading", { level: 1, name: "Settings" }),
    ).toBeVisible();
    await wayOut(page).click();
    await expect(
      page.getByRole("heading", { level: 1, name: "Settings" }),
    ).toHaveCount(0);
  });

  for (const { code, label } of languages) {
    test(`the settings lead to the legal pages: ${code}`, async ({ page }) => {
      await page.goto(from);
      await chooseInSettings(page, label);
      await settingsKey(page).click();
      await openSection(page, "legal");
      for (const name of legalPages) {
        await expect(
          page.locator(`main a[href="${legalAddress(name, code)}"]`),
        ).toBeVisible();
      }
    });
  }

  test("the settings keep whether visits may be recorded", async ({ page }) => {
    await page.goto(from);
    await settingsKey(page).click();
    await openSection(page, "legal");
    const answer = (name: string) =>
      page
        .getByRole("radiogroup", { name: "Recording of visits" })
        .getByRole("radio", { name });
    await expect(answer("Off")).toBeChecked();
    for (const [name, value] of [
      ["On", "yes"],
      ["Off", "no"],
    ] as const) {
      await expect(async () => {
        await answer(name).click();
        await expect(answer(name)).toBeChecked({ timeout: 1000 });
      }).toPass();
      // The cookie comes a moment after the choice is on screen.
      await expect
        .poll(async () => {
          const cookies = await page.context().cookies();
          return cookies.find(({ name }) => name === measuringCookieName)
            ?.value;
        })
        .toBe(value);
      await page.reload();
      await expect(answer(name)).toBeChecked();
    }
  });

  test("the settings fit the narrowest phone, in any language", async ({
    page,
  }) => {
    // Every section, once in each language.
    test.slow();
    const width = () =>
      page.evaluate(() => document.documentElement.scrollWidth);
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto(from);
    for (const { language } of inLanguages) {
      await chooseInSettings(page, language);
      await settingsKey(page).click();
      const list = page.getByRole("navigation", { name: settingsName });
      const sections = list.locator('a[href*="section="]');
      await expect(sections.first()).toBeVisible();
      expect(await width()).toBe(320);
      const count = await sections.count();
      expect(count).toBeGreaterThanOrEqual(3);
      for (let at = 0; at < count; at++) {
        const title = await sections
          .nth(at)
          .locator(".studio-setting__name")
          .textContent();
        await sections.nth(at).click();
        // It takes the place of the list, and going back brings that back.
        await expect(
          page.getByRole("heading", { level: 2, name: title!, exact: true }),
        ).toBeVisible();
        await expect(list).toBeHidden();
        expect(await width()).toBe(320);
        await page.goBack();
        await expect(list).toBeVisible();
      }
      await page.goBack();
    }
  });

  test("the list leads to every section, and a refresh keeps it open", async ({
    page,
  }) => {
    await page.goto(from);
    await settingsKey(page).click();
    const title = (name: string) =>
      page.getByRole("heading", { level: 2, name, exact: true });
    // Beside the list there is room, so the first one is open.
    await expect(title("General")).toBeVisible();
    for (const [id, name] of [
      ["notifications", "Notifications"],
      ["legal", "Legal and privacy"],
      ["general", "General"],
    ] as const) {
      await openSection(page, id);
      await expect(title(name)).toBeVisible();
      await expect(settingsSection(page, id)).toHaveAttribute(
        "aria-current",
        "page",
      );
      await page.reload();
      await expect(title(name)).toBeVisible();
    }
  });

  test("the settings lead to the guide and to what is new", async ({
    page,
  }) => {
    for (const [name, path] of [
      ["Guide", "/guide"],
      ["What's new", "/whats-new"],
    ] as const) {
      await page.goto(from);
      await settingsKey(page).click();
      await page
        .getByRole("navigation", { name: settingsName })
        .getByRole("link", { name, exact: true })
        .click();
      await expect(page).toHaveURL((url) => url.pathname === path);
    }
  });
}
