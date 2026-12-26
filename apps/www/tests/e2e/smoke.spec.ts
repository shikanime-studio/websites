import { expect, test } from "@playwright/test";

test("the studio home renders", async ({ page }) => {
  const response = await page.goto("/");

  expect(response?.status()).toBe(200);
  await expect(page).toHaveTitle("Shikanime Studio");
  await expect(
    page.getByRole("img", { name: "Shikanime Studio" }),
  ).toBeInViewport();
  await expect(page.getByRole("link", { name: "Email us" })).toHaveAttribute(
    "href",
    "mailto:contact@shikanime.studio",
  );
});

test("the arrow keys and the panel walk through the slides", async ({
  page,
}) => {
  await page.goto("/");
  const slides = page.getByRole("navigation", { name: "Slides" });
  const current = slides.locator("[aria-current]");
  const previous = page.getByRole("button", { name: "Prev" });
  const next = page.getByRole("button", { name: "Next" });
  await expect(previous).toBeDisabled();

  await page.keyboard.press("ArrowDown");
  await expect(current).toHaveAccessibleName("Mission");
  await expect(
    page.getByRole("heading", { name: /^We are committed to/ }),
  ).toBeInViewport();

  await page.keyboard.press("End");
  await expect(current).toHaveAccessibleName("Contact");
  await expect(next).toBeDisabled();

  await previous.click();
  await expect(current).toHaveAccessibleName("Ecosystem");

  await slides.getByRole("link", { name: "Projects" }).click();
  await expect(current).toHaveAccessibleName("Projects");
  await expect(
    page.getByRole("heading", { name: "Let’s make life fun yet again" }),
  ).toBeInViewport();
});

test("a slide taller than the window scrolls before it gives way", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 600 });
  await page.goto("/#ecosystem");
  const current = page.locator("[data-label]");
  await expect(current).toHaveText("Ecosystem");

  await page.keyboard.press("ArrowDown");
  await expect(current).toHaveText("Ecosystem");
});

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

test("the studio leads to its apps from any slide", async ({ page }) => {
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
