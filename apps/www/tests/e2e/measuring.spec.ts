import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { MIXPANEL } from "../../playwright.config";

/** Lists what is sent to Mixpanel, and answers in its place. */
async function listen(page: Page) {
  const sent: string[] = [];
  await page.context().route(`${MIXPANEL}/**`, (route) => {
    sent.push(route.request().url());
    return route.fulfill({ status: 200, json: { status: 1 } });
  });
  return sent;
}

const prompt = (page: Page) =>
  page.getByRole("region", { name: /May we record your visit/ });
const traces = async (page: Page) =>
  (await page.context().cookies()).filter(({ name }) => name.startsWith("mp_"));
const openSettings = (page: Page) =>
  page.getByRole("banner").getByRole("button", { name: "Settings" }).click();
/** Long enough for Mixpanel, which sends what it has every five seconds. */
const quiet = 7000;

// These start as someone who was never asked.
test.use({ storageState: { cookies: [], origins: [] } });

test("nothing is recorded without an answer, and what was left is erased", async ({
  page,
  baseURL,
}) => {
  await page
    .context()
    .addCookies([{ name: "mp_old_mixpanel", value: "x", url: baseURL! }]);
  const sent = await listen(page);
  await page.goto("/");
  await expect(prompt(page)).toBeVisible();
  await expect.poll(() => traces(page)).toEqual([]);
  await page.getByRole("link", { name: "Our mission" }).click();
  await page.waitForTimeout(quiet);
  expect(sent).toEqual([]);
  // Asked again on the next page, as nothing was said.
  await page.reload();
  await expect(prompt(page)).toBeVisible();
});

test("a no is kept, and nothing is recorded", async ({ page }) => {
  const sent = await listen(page);
  await page.goto("/");
  await prompt(page).getByRole("button", { name: "No, thanks" }).click();
  await expect(prompt(page)).toBeHidden();
  await page.reload();
  await page.waitForTimeout(quiet);
  await expect(prompt(page)).toBeHidden();
  expect(sent).toEqual([]);
  expect(await traces(page)).toEqual([]);
});

test("a yes records, until it is taken back in the settings", async ({
  page,
}) => {
  test.slow();
  const sent = await listen(page);
  await page.goto("/");
  await prompt(page).getByRole("button", { name: "Yes, you may" }).click();
  await expect(prompt(page)).toBeHidden();
  await expect.poll(() => sent.length, { timeout: 20_000 }).toBeGreaterThan(0);
  expect(await traces(page)).not.toEqual([]);

  await openSettings(page);
  const answer = (name: string) =>
    page
      .getByRole("group", { name: "Recording of visits" })
      .getByRole("radio", { name });
  await expect(answer("On")).toBeChecked();
  await answer("Off").check({ force: true });
  await expect.poll(() => traces(page)).toEqual([]);
  await page.reload();
  sent.length = 0;
  await page.waitForTimeout(quiet);
  expect(sent).toEqual([]);

  // And given again, on a browser that Mixpanel was told to leave alone.
  await openSettings(page);
  await answer("On").check({ force: true });
  await expect.poll(() => sent.length, { timeout: 20_000 }).toBeGreaterThan(0);
});

for (const width of [320, 1280]) {
  test(`both answers can be reached, ${String(width)}px wide`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 568 });
    await page.goto("/");
    for (const name of ["No, thanks", "Yes, you may"]) {
      await expect(prompt(page).getByRole("button", { name })).toBeInViewport({
        ratio: 1,
      });
    }
  });
}
