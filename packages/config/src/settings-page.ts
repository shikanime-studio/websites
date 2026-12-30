import type { Locator, Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { languages } from "@shikanime-studio/design/i18n/languages";
import { legalAddress, legalPages } from "@shikanime-studio/design/legal";
import { measuringCookieName } from "@shikanime-studio/design/measuring/answer";
import { testOwnLogo } from "./own-logo";
import { testReportedFailure } from "./reported-failure";

const settingsName = /^(?:Settings|Réglages|設定)$/;
const mismatch = /hydrat/i;

/**
 * The key in the header of every app for its settings. It leads there, and on a
 * phone it opens a panel first.
 */
export const settingsKey = (page: Page) =>
  page
    .getByRole("banner")
    .locator("a, button")
    .and(
      page
        .getByRole("link", { name: settingsName })
        .or(page.getByRole("button", { name: settingsName })),
    )
    .filter({ visible: true });

/** What a key of the header has opened. */
const panel = (page: Page) =>
  page.locator(".studio-settings-panel:popover-open");

/** Goes to the settings page, as anyone would at this width. */
export async function openSettings(page: Page) {
  const key = settingsKey(page);
  // Without the page's styles, the form for the other width shows too.
  await expect(key).toHaveCount(1);
  await page.waitForLoadState();
  const isPanel = (await key.getAttribute("popovertarget")) !== null;
  await key.click();
  if (isPanel) await panel(page).locator(".studio-choice--all").click();
}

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
 * Opens what the header has for the theme or the language: a key for each, and
 * on a phone the panel of the settings.
 */
export async function openInNavbar(page: Page, what: "theme" | "language") {
  const key = page
    .getByRole("banner")
    .locator(
      `[popovertarget="studio-${what}"], [popovertarget="studio-settings"]`,
    )
    .filter({ visible: true })
    .first();
  await key.click();
  await expect(panel(page)).toBeVisible();
  return panel(page);
}

/** Chooses a theme by its English name, or a language by its own. */
export async function chooseInNavbar(page: Page, name: string) {
  const language = languages.find(({ label }) => label === name);
  const opened = await openInNavbar(page, language ? "language" : "theme");
  const link = opened.getByRole("link", { name, exact: true });
  const choice = opened.getByRole("radio", { name, exact: true });
  await expect(link.or(choice)).toBeVisible();
  // Where each language has an address, it leads there.
  if (await link.isVisible()) return link.click();
  // A press before the page's scripts run changes nothing.
  await expect(async () => {
    // The row is what one sees and presses.
    await choice.check({ force: true, timeout: 1000 });
    await expect(choice).toBeChecked({ timeout: 1000 });
  }).toPass();
  // Pressed before the page's scripts run, it counts once they do.
  if (language) {
    await expect(page.locator("html")).toHaveAttribute("lang", language.code);
  }
  // The first press only takes away the tooltip under the mouse, if one shows.
  await expect(async () => {
    await page.keyboard.press("Escape");
    await expect(opened).toHaveCount(0, { timeout: 1000 });
  }).toPass();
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
      await chooseInNavbar(page, language);
      await expect(page.locator("html")).toHaveAttribute("lang", lang);
      await page.reload();
      await openSettings(page);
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
      await chooseInNavbar(page, name);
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

      await chooseInNavbar(page, "System");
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
      const lookKey = (name: string) =>
        banner.getByRole("button", { name, exact: true });
      await expect(signIn).toBeVisible();
      // A phone has no room for these two, which are behind the settings.
      const look = width < 768 ? [] : [lookKey("Theme"), lookKey("Language")];
      let end = 0;
      for (const key of [bell, ...look, settingsKey(page), signIn]) {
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
    await openSettings(page);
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
      await chooseInNavbar(page, label);
      await openSettings(page);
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
    await openSettings(page);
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
      await chooseInNavbar(page, language);
      await openSettings(page);
      const list = page.getByRole("navigation", { name: settingsName });
      const sections = list.locator('a[href*="section="]');
      await expect(sections.first()).toBeVisible();
      expect(await width()).toBe(320);
      const count = await sections.count();
      expect(count).toBeGreaterThanOrEqual(2);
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
      await expect(settingsKey(page)).toBeVisible();
    }
  });

  test("the list leads to every section, and a refresh keeps it open", async ({
    page,
  }) => {
    await page.goto(from);
    await openSettings(page);
    const title = (name: string) =>
      page.getByRole("heading", { level: 2, name, exact: true });
    // Beside the list there is room, so the first one is open.
    await expect(title("Notifications")).toBeVisible();
    for (const [id, name] of [
      ["legal", "Legal and privacy"],
      ["notifications", "Notifications"],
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

  test("the settings leave the guide and what is new to the header", async ({
    page,
  }) => {
    await page.goto(from);
    await openSettings(page);
    const list = page.getByRole("navigation", { name: settingsName });
    await expect(list.getByRole("link").first()).toBeVisible();
    for (const [name, path] of [
      ["Guide", "/guide"],
      ["What's new", "/whats-new"],
    ] as const) {
      await expect(list.getByRole("link", { name })).toHaveCount(0);
      const way = page.getByRole("banner").getByRole("link", { name });
      await expect(way).toHaveAttribute("href", path);
    }
  });
}
