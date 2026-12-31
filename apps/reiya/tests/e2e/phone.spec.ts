import { expect, test } from "@playwright/test";
import { phone, testOnPhones } from "@shikanime-studio/config/phone-page";
import { openSettings } from "@shikanime-studio/config/settings-page";

/** Reiya on a phone, where it should pass for an app of the phone's own. */

test.use(phone());

testOnPhones([
  "/",
  "/explore",
  "/following",
  "/settings",
  "/legal/privacy",
  "/whats-new",
]);

test("the tabs stay under the thumb, and lead to the pages", async ({
  page,
}) => {
  await page.goto("/");
  const tabs = page.getByRole("navigation", { name: "Reiya on a phone" });
  const atTheFoot = async () => {
    const box = (await tabs.boundingBox())!;
    expect(box.y + box.height).toBeCloseTo(760, 0);
  };
  await expect(tabs.getByRole("link", { name: "Home" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await atTheFoot();
  await page.evaluate(() => window.scrollTo(0, 600));
  await atTheFoot();

  await expect(async () => {
    await tabs.getByRole("link", { name: "Explore" }).tap();
    await expect(page).toHaveURL(/\/explore$/, { timeout: 2000 });
  }).toPass();
  await expect(tabs.getByRole("link", { name: "Explore" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await expect(
    page.getByRole("main").getByRole("search").getByRole("textbox"),
  ).toBeVisible();

  // A page that the tabs do not have leads back on the line under the header.
  await tabs.getByRole("link", { name: "Home" }).tap();
  // A new dev server may load the page again while it compiles the next one.
  await expect(async () => {
    await openSettings(page);
    await expect(page).toHaveURL(/\/settings$/, { timeout: 2000 });
  }).toPass();
  const way = page.getByRole("navigation", { name: "Where this page is" });
  await way.getByRole("link", { name: "Home" }).tap();
  await expect(page).toHaveURL("/");
  await expect(way).toHaveCount(0);
});

test("an item fills the screen, with its action at the foot", async ({
  page,
}) => {
  await page.goto("/explore");
  const item = page
    .getByRole("tabpanel")
    .getByRole("heading")
    .getByRole("link")
    .first();
  await item.tap();

  const window = page.getByRole("dialog");
  const action = window.getByRole("button", { name: "Request this style" });
  await expect(action).toBeInViewport({ ratio: 1 });
  const box = (await window.boundingBox())!;
  expect([box.width, box.height]).toEqual([390, 760]);

  await window.getByRole("button", { name: "Close" }).tap();
  await expect(window).toHaveCount(0);
});

test("the account is in Accounts, also from an older link", async ({
  request,
}) => {
  const answer = await request.get("/user", { maxRedirects: 0 });
  expect(answer.status()).toBeGreaterThanOrEqual(300);
  const { location } = answer.headers();
  expect(location).toMatch(/\/settings$/);
});

test("it can be put on the home screen", async ({ page, request }) => {
  await page.goto("/");
  const href = await page.locator('link[rel="manifest"]').getAttribute("href");
  const manifest = (await (await request.get(href!)).json()) as {
    display: string;
    icons: Array<{ src: string }>;
  };
  expect(manifest.display).toBe("standalone");
  const touchIcon = await page
    .locator('link[rel="apple-touch-icon"]')
    .getAttribute("href");
  for (const src of [touchIcon!, ...manifest.icons.map((icon) => icon.src)]) {
    const icon = await request.get(src);
    expect(icon.headers()["content-type"]).toBe("image/png");
  }
});

test("its own logo is in the tab", async ({ page, request }) => {
  await page.goto("/");
  const tabIcon = page.locator('link[rel="icon"]');
  await expect(tabIcon).toHaveCount(1);
  const icon = await request.get((await tabIcon.getAttribute("href"))!);
  expect(icon.headers()["content-type"]).toContain("image/svg+xml");
});
