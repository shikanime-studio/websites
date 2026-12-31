import type { Locator } from "@playwright/test";
import { expect, test } from "@playwright/test";
import {
  chooseInNavbar,
  openLook,
} from "@shikanime-studio/config/settings-page";
import { studioApps, studioSite } from "@shikanime-studio/design/apps";
import { sections } from "../../src/data/sections";

/** Whether all of it is in the window. */
const seen = (locator: Locator) =>
  expect(locator)
    .toBeInViewport({ ratio: 1, timeout: 100 })
    .then(
      () => true,
      () => false,
    );

test("the studio home renders", async ({ page }) => {
  const response = await page.goto("/");

  expect(response?.status()).toBe(200);
  await expect(page).toHaveTitle(/^Shikanime Studio — /);
  await expect(
    page.getByRole("banner").getByRole("link", { name: /^Shikanime/ }),
  ).toBeInViewport();
  await expect(
    page.getByRole("heading", { level: 1, name: /life fun again/ }),
  ).toBeInViewport();
  await expect(
    page.getByRole("link", { name: "contact@shikanime.studio" }),
  ).toHaveAttribute("href", "mailto:contact@shikanime.studio");
});

test("the opening leads to the mission, before the apps", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Our mission" }).click();
  await expect(page).toHaveURL(/#mission$/);
  await expect(
    page.getByRole("heading", { level: 2, name: /We turn dreams/ }),
  ).toBeInViewport({ ratio: 1 });
});

test("the header leads to each section and lights the one on show", async ({
  page,
}) => {
  await page.goto("/");
  const sections = page.getByRole("navigation", { name: "Sections" });
  await expect(sections.locator("[aria-current]")).toHaveText("Home");

  for (const name of ["Mission", "Ecosystem", "Contact", "Home"]) {
    await sections.getByRole("link", { name }).click();
    await expect(sections.locator("[aria-current]")).toHaveText(name);
  }
});

for (const [width, address] of [
  [320, "/"],
  [390, "/"],
  [320, "/fr/"],
  [320, "/ja/"],
] as const) {
  test(`the page and its header fit a phone ${String(width)}px wide at ${address}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 664 });
    await page.goto(address);

    await expect(
      page.locator("[popovertarget=studio-settings]"),
    ).toBeInViewport({
      ratio: 1,
    });
    await page.locator("[popovertarget=studio-apps]").click();
    await expect(page.locator("#studio-apps")).toBeInViewport({ ratio: 1 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
  });
}

for (const [width, height] of [
  [390, 664],
  [320, 568],
  [1440, 900],
] as const) {
  test(`every section fills ${String(width)} by ${String(height)}, and scrolling rests on one`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    const header = (await page.getByRole("banner").boundingBox())!.height;
    const tops = await page.locator("main section").evaluateAll((sections) =>
      sections.map((section) => {
        const { top, height: tall } = section.getBoundingClientRect();
        return { top: top + scrollY, tall };
      }),
    );
    expect(tops).toHaveLength(4);
    for (const { tall } of tops) {
      expect(tall).toBeGreaterThanOrEqual(Math.floor(height - header));
    }

    // Most of the way to the second section, which then comes the rest.
    await page.mouse.move(width / 2, height / 2);
    await page.mouse.wheel(0, (tops[1]!.top - header) * 0.8);
    await expect
      .poll(() => page.evaluate(() => scrollY))
      .toBeCloseTo(tops[1]!.top - header, -0.5);
  });
}

test("one who reads before the scripts are there stays in place", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 664 });
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/*", async (route) => {
    if (route.request().resourceType() === "script") await held;
    await route.continue();
  });
  await page.goto("/legal/terms/", { waitUntil: "commit" });
  await expect(page.getByRole("article")).toBeVisible();
  await page.evaluate(() => scrollTo(0, 400));
  release();
  await page.waitForLoadState("networkidle");
  expect(await page.evaluate(() => scrollY)).toBe(400);
});

for (const { id } of sections) {
  test(`the address of ${id} opens right there, without a way from the top`, async ({
    page,
  }) => {
    // A smooth scroll that starts while the page loads can be cut off halfway.
    await page.addInitScript(() => {
      const places: { scrolled: number; top: number }[] = [];
      Object.assign(window, { places });
      document.addEventListener("scroll", () => {
        const { top } = document
          .querySelector(location.hash)!
          .getBoundingClientRect();
        places.push({ scrolled: scrollY, top });
      });
    });
    await page.goto(`/#${id}`, { waitUntil: "networkidle" });
    const header = (await page.getByRole("banner").boundingBox())!.height;
    const isThere = ({ top }: { top: number }) => Math.abs(top - header) < 2;
    const places: { scrolled: number; top: number }[] = await page.evaluate(
      () => Reflect.get(window, "places"),
    );
    expect(places.slice(-1).map(isThere)).toEqual([true]);
    // The page may rest on its opening first, a line's width from the top.
    const between = places.filter(
      (place) => place.scrolled > 1 && !isThere(place),
    );
    expect(between).toEqual([]);
  });
}

test("a key of the page leads smoothly to its section", async ({ page }) => {
  await page.goto("/", { waitUntil: "networkidle" });
  const scrolls = page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        let count = 0;
        document.addEventListener("scroll", () => (count += 1));
        document.addEventListener("scrollend", () => resolve(count));
      }),
  );
  await page.locator('main a[href="#mission"]').click();
  expect(await scrolls).toBeGreaterThan(2);
  await expect(page.locator("#mission h2")).toBeInViewport();
});

test("a section taller than the window can be read to its end", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 420 });
  await page.goto("/#mission", { waitUntil: "networkidle" });
  const foot = page.locator("#mission dl > div").last();
  await page.mouse.move(195, 200);
  for (let i = 0; i < 12 && !(await seen(foot)); i++) {
    await page.mouse.wheel(0, 120);
    await page.waitForTimeout(500);
  }
  await page.waitForTimeout(500);
  await expect(foot).toBeInViewport({ ratio: 1 });
});

for (const { theme, ground } of [
  { theme: "Light", ground: "rgb(242, 241, 236)" },
  { theme: "Dark", ground: "rgb(20, 20, 19)" },
] as const) {
  test(`the ${theme} theme is kept, whatever the device's is`, async ({
    page,
  }) => {
    const shown = () =>
      page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    for (const colorScheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme });
      await page.goto("/", { waitUntil: "networkidle" });
      await chooseInNavbar(page, theme);
      expect(await shown()).toBe(ground);

      await page.reload({ waitUntil: "networkidle" });
      expect(await shown()).toBe(ground);
      const themes = await openLook(page);
      await expect(themes.getByRole("radio", { name: theme })).toBeChecked();
      await page.keyboard.press("Escape");

      // Back to the device's.
      await chooseInNavbar(page, "System");
      await expect(page.locator("html")).not.toHaveAttribute("data-theme");
    }
  });
}

test("the ecosystem tells about the app that is chosen", async ({ page }) => {
  await page.goto("/#ecosystem", { waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { name: "Fade" })).toBeVisible();

  await page.getByRole("button", { name: "Sorties" }).click();
  await expect(page.getByRole("heading", { name: "Sorties" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Fade" })).toBeHidden();
  await expect(
    page.getByRole("link", { name: "Open Sorties" }),
  ).toHaveAttribute("href", "https://sorties.shikanime.studio");
});

test("on a phone each app is one row that opens it", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 });
  await page.goto("/#ecosystem", { waitUntil: "networkidle" });
  const row = page.getByRole("row", { name: /Transfert/ });
  await expect(row).toContainText("Sending files");
  const href = await row
    .getByRole("link", { name: "Open Transfert" })
    .getAttribute("href");
  // Under its name too, which is no link by itself.
  const reached = async () => {
    // Only what is on the screen can be reached.
    await row.scrollIntoViewIfNeeded();
    const { x, y, height } = (await row.boundingBox())!;
    return page.evaluate(
      ([left, top]) =>
        document
          .elementFromPoint(left!, top!)
          ?.closest("a")
          ?.getAttribute("href"),
      [x + 20, y + height / 2],
    );
  };
  await expect.poll(reached).toBe(href);
});

test("the contact section has one way to write, and one to careers", async ({
  page,
}) => {
  await page.goto("/#contact");
  const contact = page.getByRole("region", { name: /Say hello/ });
  await expect(contact.locator('a[href^="mailto:"]')).toHaveText([
    "contact@shikanime.studio",
  ]);
  await expect(contact.getByRole("link", { name: /careers/i })).toHaveAttribute(
    "href",
    "https://linkedin.com/company/shikanime-studio/jobs",
  );
});

for (const width of [1280, 320]) {
  test(`the header alone leads to every app, ${String(width)}px wide`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 720 });
    await page.goto("/");
    await page.getByRole("button", { name: "change app" }).click();
    const apps = page.getByRole("navigation", { name: "Apps", exact: true });
    const places = await apps
      .getByRole("link")
      .evaluateAll((links) => links.map((link) => link.getAttribute("href")));
    expect(places).toEqual([studioSite, ...studioApps].map(({ href }) => href));
    await expect(apps.getByRole("link").last()).toBeInViewport({ ratio: 1 });

    await expect(page.getByRole("contentinfo")).toHaveCount(0);
  });
}

test("a page that does not exist leads home", async ({ page }) => {
  const response = await page.goto("/nowhere");

  expect(response?.status()).toBe(404);
  await page.getByRole("link", { name: "Go home" }).click();
  await expect(page).toHaveTitle(/^Shikanime Studio — /);
});

test("the studio's name in the header leads to its apps, from the keyboard too", async ({
  page,
}) => {
  await page.goto("/");
  const apps = page.getByRole("navigation", { name: "Apps", exact: true });
  await expect(apps).toBeHidden();

  const name = page.getByRole("button", { name: "change app" });
  await name.focus();
  await page.keyboard.press("Enter");
  await expect(apps.getByRole("link", { name: /^Reiya/ })).toHaveAttribute(
    "href",
    "https://reiya.shikanime.studio",
  );

  await page.keyboard.press("Tab");
  await expect(
    apps.getByRole("link", { name: /^Shikanime Studio/ }),
  ).toBeFocused();

  await page.keyboard.press("Escape");
  await expect(apps).toBeHidden();
  await expect(name).toBeFocused();
});
