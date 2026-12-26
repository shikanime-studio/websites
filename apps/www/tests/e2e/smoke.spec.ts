import { expect, test } from "@playwright/test";

test("the studio home renders", async ({ page }) => {
  const response = await page.goto("/");

  expect(response?.status()).toBe(200);
  await expect(page).toHaveTitle("Shikanime Studio");
  await expect(
    page.getByRole("heading", { level: 1, name: "Shikanime Studio" }),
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
    page.getByRole("heading", { name: "Our dream" }),
  ).toBeInViewport();

  await page.keyboard.press("End");
  await expect(current).toHaveAccessibleName("Contact");
  await expect(next).toBeDisabled();

  await previous.click();
  await expect(current).toHaveAccessibleName("Projects");

  await slides.getByRole("link", { name: "Work" }).click();
  await expect(current).toHaveAccessibleName("Work");
  await expect(
    page.getByRole("heading", { name: "What we’ve made" }),
  ).toBeInViewport();
});

test("a slide taller than the window scrolls before it gives way", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 600 });
  await page.goto("/#work");
  const current = page.locator("[data-counter]");
  await expect(current).toHaveText("03 / 05");

  await page.keyboard.press("ArrowDown");
  await expect(current).toHaveText("03 / 05");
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

test("the work of the studio can be opened", async ({ page }) => {
  await page.goto("/");
  const work = page.getByRole("region", { name: "What we’ve made" });
  for (const name of ["Fade", "Hikari", "Reiya", "Transfert"]) {
    await expect(
      work.getByRole("link").filter({ hasText: `Open ${name}` }),
    ).toHaveAttribute("href", `https://${name.toLowerCase()}.shikanime.studio`);
  }
  await expect(
    page.getByRole("region", { name: "What we dream up" }).getByRole("link"),
  ).toHaveText([/Infinity Horizons/, /Project Elkia/]);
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
