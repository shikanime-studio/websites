import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { bitmapFile } from "../testings/chart";
import { enter, openFolder } from "../testings/folder";

/** A folder with far more photos than the screen has room for. */

const Count = 400;
const nameOf = (index: number) => `${String(index).padStart(3, "0")}.bmp`;
const files = Array.from({ length: Count }, (_, i) =>
  bitmapFile(nameOf(i), 12, 8, () => [i % 256, 90, 160]),
);

/** Counts the small pictures that the page was given. */
const countThumbnails = (page: Page) =>
  page.addInitScript(() => {
    const make = URL.createObjectURL.bind(URL);
    const counts = window as unknown as { made: number };
    counts.made = 0;
    URL.createObjectURL = (source) => {
      if (source instanceof Blob && source.type === "image/webp") counts.made++;
      return make(source);
    };
  });
const made = (page: Page) =>
  page.evaluate(() => (window as unknown as { made: number }).made);

/** The row of photos in Edit, or the rows of them in the Library. */
type List = "Filmstrip" | "All photos";

const pictureOf = (page: Page, list: List, index: number) =>
  page
    .getByRole("group", { name: list })
    .getByRole("button", { name: `Select ${nameOf(index)}` })
    .getByRole("img");

/** All that it waits for has come, and nothing else does. */
async function rested(page: Page) {
  let last = await made(page);
  await expect
    .poll(
      async () => {
        const before = last;
        last = await made(page);
        return last === before;
      },
      { intervals: [1000] },
    )
    .toBe(true);
  return last;
}

test("only the photos near the screen are loaded, also after a jump", async ({
  page,
}) => {
  await countThumbnails(page);
  await openFolder(page, files);
  await expect(pictureOf(page, "Filmstrip", 0)).toBeVisible();
  const first = await rested(page);
  expect(first).toBeLessThan(Count / 4);

  await page.keyboard.press("End");
  await expect(pictureOf(page, "Filmstrip", Count - 1)).toBeVisible();
  expect(await rested(page)).toBeLessThan(Count / 2);

  // Those that were loaded are not made again for who comes back.
  await page.keyboard.press("Home");
  await expect(pictureOf(page, "Filmstrip", 0)).toBeVisible();
  expect(await rested(page)).toBeLessThan(Count / 2);

  await enter(page, "Library");
  await expect(pictureOf(page, "All photos", 0)).toBeVisible();
  await page.keyboard.press("End");
  await expect(pictureOf(page, "All photos", Count - 1)).toBeVisible();
  expect(await rested(page)).toBeLessThan(Count);
});
