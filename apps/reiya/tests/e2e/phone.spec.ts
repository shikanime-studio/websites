import { expect, test } from "@playwright/test";

/** Reiya on a phone, where it should pass for an app of the phone's own. */

test.use({
  viewport: { width: 390, height: 760 },
  hasTouch: true,
  isMobile: true,
});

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

  await tabs.getByRole("link", { name: "You" }).tap();
  await expect(
    page.getByRole("main").getByRole("button", { name: /sign in/i }),
  ).toBeVisible();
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
