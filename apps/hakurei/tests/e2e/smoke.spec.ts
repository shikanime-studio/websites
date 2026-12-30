import { expect, test } from "@playwright/test";

test("the page says what the game is, and that it is not out", async ({
  page,
}) => {
  const response = await page.goto("/");

  expect(response?.status()).toBe(200);
  await expect(
    page.getByRole("heading", { level: 1, name: "Hakurei" }),
  ).toBeInViewport();
  await expect(page.getByText("In the making, and not out yet.")).toBeVisible();
  await expect(page.getByText(/unofficial fan work/)).toBeAttached();
  await expect(
    page.getByRole("link", { name: "Follow it on GitHub" }),
  ).toHaveAttribute("href", "https://github.com/shikanime-studio/hakurei");
});

test("the gate leads to a turn to play", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Play a turn" }).click();
  await expect(
    page.getByRole("heading", { name: "Danmaku you can think about" }),
  ).toBeInViewport();
});

test("the land unrolls to the side", async ({ page }) => {
  await page.goto("/");
  const back = page.getByRole("button", { name: "Back" });
  const onward = page.getByRole("button", { name: "Onward" });
  const forest = page.getByText(/^Full of spores/);
  await expect(back).toBeDisabled();
  await onward.click();
  // Again, before the land has come to rest.
  await onward.click();
  await expect(forest).toBeInViewport({ ratio: 1 });
  await expect(back).toBeEnabled();
});

test("an address that is nowhere leads home", async ({ page }) => {
  const response = await page.goto("/fr/nulle-part");
  expect(response?.status()).toBe(404);
  await page.getByRole("main").getByRole("link").click();
  await expect(page).toHaveURL("/fr/");
});

for (const [width, address] of [
  [320, "/"],
  [390, "/"],
  [320, "/fr/"],
  [320, "/ja/"],
] as const) {
  test(`the page fits a phone ${String(width)}px wide at ${address}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 700 });
    await page.goto(address);
    // Also what sticks out behind an edge that cuts it off.
    const wide = await page.evaluate(() =>
      Array.from(document.querySelectorAll("button, h1, h2, h3, h4, p"))
        .filter((one) => !one.closest(".scroll"))
        .filter((one) => one.getBoundingClientRect().right > innerWidth)
        .map((one) => one.textContent),
    );
    expect(wide).toEqual([]);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
  });
}
