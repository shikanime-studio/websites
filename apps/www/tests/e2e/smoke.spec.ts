import { expect, test } from "@playwright/test";

test("the studio home renders", async ({ page }) => {
  const response = await page.goto("/");

  expect(response?.status()).toBe(200);
  await expect(page).toHaveTitle("Shikanime Studio");
  await expect(
    page.getByRole("banner").getByRole("link", { name: /^Shikanime/ }),
  ).toBeInViewport();
  await expect(
    page.getByRole("heading", { level: 1, name: /dream/ }),
  ).toBeInViewport();
  await expect(page.getByRole("link", { name: "Email us" })).toHaveAttribute(
    "href",
    "mailto:contact@shikanime.studio",
  );
});

test("the header leads to each section and lights the one on show", async ({
  page,
}) => {
  await page.goto("/");
  const sections = page.getByRole("navigation", { name: "Sections" });
  await expect(sections.locator("[aria-current]")).toHaveCount(0);

  for (const name of ["Mission", "Projects", "Ecosystem", "Contact"]) {
    await sections.getByRole("link", { name }).click();
    await expect(sections.locator("[aria-current]")).toHaveText(name);
  }
});

for (const width of [320, 390]) {
  test(`the page and its header fit a phone ${String(width)}px wide`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 664 });
    await page.goto("/");

    await expect(page.getByRole("button", { name: "Apps" })).toBeInViewport({
      ratio: 1,
    });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
  });
}

test("the chosen panel colour is kept", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  const ground = () =>
    page.evaluate(
      () => getComputedStyle(document.documentElement).backgroundColor,
    );
  expect(await ground()).toBe("rgb(242, 241, 236)");

  await page.getByRole("button", { name: "Dark" }).click();
  expect(await ground()).toBe("rgb(20, 20, 19)");

  await page.reload();
  expect(await ground()).toBe("rgb(20, 20, 19)");
  await expect(page.getByRole("button", { name: "Dark" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});

test("the ecosystem tells about the app that is chosen", async ({ page }) => {
  await page.goto("/#ecosystem");
  await expect(page.getByRole("heading", { name: "Fade" })).toBeVisible();

  await page.getByRole("button", { name: "Hikari" }).click();
  await expect(page.getByRole("heading", { name: "Hikari" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Fade" })).toBeHidden();
  await expect(page.getByRole("link", { name: "Open Hikari" })).toHaveAttribute(
    "href",
    "https://hikari.shikanime.studio",
  );
});

test("the projects lead to their own pages", async ({ page }) => {
  await page.goto("/#projects");
  const projects = page.getByRole("region", {
    name: "Let’s make life fun yet again",
  });
  await expect(projects.getByRole("link")).toHaveText([
    /Infinity Horizons/,
    /Project Elkia/,
  ]);
});

test("the email address can be copied", async ({ context, page }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/#contact");
  await page.getByRole("button", { name: "Copy email" }).click();

  await expect(page.getByRole("status")).toHaveText(
    "Copied: contact@shikanime.studio",
  );
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    "contact@shikanime.studio",
  );
});

test("a page that does not exist leads home", async ({ page }) => {
  const response = await page.goto("/nowhere");

  expect(response?.status()).toBe(404);
  await page.getByRole("link", { name: "Go home" }).click();
  await expect(page).toHaveTitle("Shikanime Studio");
});

test("the studio leads to its apps from the header", async ({ page }) => {
  await page.goto("/");
  const apps = page.getByRole("navigation", { name: "Studio apps" });
  await expect(apps).toBeHidden();

  await page.getByRole("button", { name: "Apps" }).click();
  await expect(apps.getByRole("link", { name: /^Reiya/ })).toHaveAttribute(
    "href",
    "https://reiya.shikanime.studio",
  );

  await page.keyboard.press("Escape");
  await expect(apps).toBeHidden();
});
