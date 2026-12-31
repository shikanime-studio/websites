import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";

const drawing =
  '<svg xmlns="http://www.w3.org/2000/svg" width="4" height="3"/>';

/** Holds back every picture, until it is told how they end. */
async function holdPictures(page: Page) {
  let finish: (end: "shown" | "failed") => void = () => {};
  const ended = new Promise<"shown" | "failed">((resolve) => {
    finish = resolve;
  });
  await page.route("**", async (route) => {
    if (route.request().resourceType() !== "image") return route.fallback();
    return (await ended) === "shown"
      ? route.fulfill({ body: drawing, contentType: "image/svg+xml" })
      : route.abort();
  });
  return finish;
}

for (const end of ["shown", "failed"] as const) {
  test(`a picture has a ring in its place, and then is ${end}`, async ({
    page,
  }) => {
    const finish = await holdPictures(page);
    await page.goto("/explore", { waitUntil: "domcontentloaded" });
    const place = page.getByRole("main").locator(".studio-picture").first();
    await expect(place).toHaveAttribute("data-picture", "loading");
    const ring = () =>
      place.evaluate((it) => {
        const { content, width } = getComputedStyle(it, "::before");
        return content === "none" ? 0 : Number.parseFloat(width);
      });
    await expect.poll(ring).toBeGreaterThan(0);
    const before = await place.boundingBox();

    finish(end);
    // The page has to be alive for that, which a new dev server takes long for.
    await expect(place).toHaveAttribute("data-picture", end, {
      timeout: 20_000,
    });
    expect(await ring()).toBe(0);
    expect(await place.boundingBox()).toEqual(before);
  });
}
