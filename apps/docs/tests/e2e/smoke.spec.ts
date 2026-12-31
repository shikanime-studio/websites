import { expect, test } from "@playwright/test";
import { testOwnLogo } from "@shikanime-studio/config/own-logo";
import {
  chooseInNavbar,
  openInNavbar,
} from "@shikanime-studio/config/settings-page";
import { studioApps, studioSite } from "@shikanime-studio/design/apps";
import { studioWords } from "@shikanime-studio/design/i18n/studio-words";
import { sections } from "../../src/data/sections";
import { addressOf } from "../../src/lib/addresses";

const phone = { width: 320, height: 640 };

testOwnLogo("/");

test("the docs home renders", async ({ page }) => {
  const response = await page.goto("/");

  expect(response?.status()).toBe(200);
  await expect(page).toHaveTitle(/Shikanime Studio Docs$/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

test("its own logo is in the tab", async ({ page, request }) => {
  await page.goto("/");
  const tabIcon = page.locator('link[rel="icon"]');
  await expect(tabIcon).toHaveCount(1);
  const icon = await request.get((await tabIcon.getAttribute("href"))!);
  expect(icon.headers()["content-type"]).toContain("image/svg+xml");
});

test("the navigation bar leads to each section and lights it", async ({
  page,
}) => {
  await page.goto("/");
  const bar = page.getByRole("navigation", { name: "Main" });

  for (const { path, label } of sections) {
    await bar.getByRole("link", { name: label }).click();
    await expect(page).toHaveURL(addressOf(path));
    await expect(bar.locator("[aria-current]")).toHaveText(label);
  }
});

test("the name of the site opens the way to every app", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Docs: change app" }).click();

  const apps = page.getByRole("navigation", { name: "Apps", exact: true });
  for (const { name, href } of [studioSite, ...studioApps]) {
    await expect(
      apps.getByRole("link", { name: new RegExp(`^${name}`) }),
    ).toHaveAttribute("href", href);
  }
});

test("a reader goes down to a page of an app, and back up", async ({
  page,
}) => {
  await page.goto("/products/");
  const side = page.getByRole("navigation", { name: "Pages of this section" });
  await expect(side.getByRole("link", { name: "Develop" })).toHaveCount(0);
  await side.getByRole("link", { name: "Fade", exact: true }).click();
  await side.getByRole("link", { name: "Develop" }).click();
  await expect(page).toHaveURL("/products/fade/develop/");

  // The list has every page above, so no path stands over the text.
  await expect(
    page.getByRole("navigation", { name: studioWords.en.path }),
  ).toHaveCount(0);
  await side.getByRole("link", { name: "Fade", exact: true }).click();
  await expect(page).toHaveURL("/products/fade/");

  await page.setViewportSize(phone);
  await page.goto("/products/fade/develop/", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: /^Pages of this section/ }).click();
  await side.getByRole("link", { name: "Fade", exact: true }).click();
  await expect(page).toHaveURL("/products/fade/");
});

test("on a phone, tabs and the list of pages lead everywhere", async ({
  page,
}) => {
  await page.setViewportSize(phone);
  await page.goto("/");
  const tabs = page.getByRole("navigation", { name: "Sections" });
  for (const { path, label } of sections) {
    await tabs.getByRole("link", { name: label }).click();
    await expect(page).toHaveURL(addressOf(path));
  }

  await page.goto("/services/");
  const side = page.getByRole("navigation", { name: "Pages of this section" });
  await expect(side).toBeHidden();
  await page.getByRole("button", { name: /^Pages of this section/ }).click();
  await side.getByRole("link").last().click();
  await expect(page).not.toHaveURL("/services/");
  await expect(side).toBeHidden();
});

test("on a phone, the parts of a page open and close", async ({ page }) => {
  await page.setViewportSize(phone);
  await page.goto("/products/fade/", { waitUntil: "networkidle" });
  const parts = page.getByRole("navigation", { name: "On this page" });
  await page.getByRole("button", { name: "On this page" }).click();
  const part = parts.getByRole("link").last();
  const name = ((await part.textContent()) ?? "").trim();
  await part.click();

  await expect(parts).toBeHidden();
  await expect(
    page.getByRole("heading", { name, exact: true }),
  ).toBeInViewport();
});

test("the system map draws its diagram, in the theme that is chosen", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/platform/system-map/");
  const diagram = page.locator(".diagram svg").first();
  const box = diagram.locator(".node rect").first();
  await expect(diagram).toBeVisible();
  const before = await box.evaluate((node) => getComputedStyle(node).fill);

  await chooseInNavbar(page, "Dark");
  await expect
    .poll(() => box.evaluate((node) => getComputedStyle(node).fill))
    .not.toBe(before);

  // The choice stays for the next page.
  await page.goto("/products/");
  const themes = await openInNavbar(page, "theme");
  await expect(themes.getByRole("radio", { name: "Dark" })).toBeChecked();
});

test("code can be copied", async ({ context, page }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/products/docs/develop/");
  const code = page.locator(".code").first();
  const text = (await code.locator("pre").textContent()) ?? "";
  await code.hover();
  await code.getByRole("button", { name: "Copy" }).click();
  await expect(code.getByRole("button")).toHaveText("Copied");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    text.trimEnd(),
  );
});

test("an address without a page says so", async ({ page }) => {
  const response = await page.goto("/no/such/page/");
  expect(response?.status()).toBe(404);
  await page.getByRole("main").getByRole("link").click();
  await expect(page).toHaveURL("/");
});
