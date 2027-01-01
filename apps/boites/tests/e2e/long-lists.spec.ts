import type { Locator, Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { add, newFiles } from "../testings/new-files";
import { filesIn, openFiles, signInWithRoom } from "../testings/people";

const count = 130;

/** The names that are in sight now, from the top on. */
const inSight = (things: Locator) =>
  things.evaluateAll((all) =>
    all
      .filter((thing) => {
        const { top, bottom } = thing.getBoundingClientRect();
        return top >= 0 && bottom <= innerHeight;
      })
      .map((thing) => thing.getAttribute("aria-posinset")),
  );

/** Moves the page as a wheel does, until it rests. */
async function wheel(page: Page, by: number) {
  const from = await page.evaluate(() => scrollY);
  const end = await page.evaluate(
    () => document.documentElement.scrollHeight - innerHeight,
  );
  await page.mouse.wheel(0, by);
  if (by > 0 ? from < end - 1 : from > 0) {
    await page.waitForFunction((before) => scrollY !== before, from);
  }
  let last = -1;
  await expect
    .poll(async () => {
      const before = last;
      last = await page.evaluate(() => scrollY);
      return last === before;
    })
    .toBe(true);
}

/** The server takes its time from here on. */
const slowDown = (page: Page) =>
  page.route(/\/rpc/, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 500));
    await route.continue();
  });

for (const [device, viewport] of Object.entries({
  phone: { width: 390, height: 844 },
  desktop: { width: 1280, height: 800 },
})) {
  test(`a folder with many files has those in sight: ${device}`, async ({
    context,
    page,
    baseURL,
  }) => {
    test.slow();
    await page.setViewportSize(viewport);
    await signInWithRoom(context, baseURL);
    await openFiles(page);
    await add(page, await newFiles(count));
    const files = filesIn(page);
    // Each of them is sent before the list has them.
    await expect(files.first()).toHaveAttribute("aria-setsize", `${count}`, {
      timeout: 60_000,
    });
    expect(await files.count()).toBeLessThan(count / 2);

    // All of it can be reached, and nothing is left out on the way.
    const seen = new Set<string | null>();
    for (let at = 0; seen.size < count && at < 60; at += 1) {
      for (const place of await inSight(files)) seen.add(place);
      await wheel(page, viewport.height / 3);
    }
    expect(seen.size).toBe(count);

    // Another page and back, it is where it was, however late its files come.
    await wheel(page, -viewport.height * 2);
    const before = await inSight(files);
    expect(before.length).toBeGreaterThan(0);
    await page.getByRole("link", { name: "Bin" }).first().click();
    await expect(page).toHaveURL(/\/bin$/);
    await slowDown(page);
    await page.goBack();
    await expect.poll(() => inSight(files)).toEqual(before);
  });
}
