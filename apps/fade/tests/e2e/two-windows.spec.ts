import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import * as fc from "fast-check";
import { button, listedPhoto } from "../testings/controls";
import {
  enter,
  fixture,
  openFolder,
  photo,
  press,
  settled,
  slider,
  toAllPhotos,
  versions,
} from "../testings/folder";

/** One photo that is open in two windows, where neither may lose anything. */

const name = "_DSC0385.JPG";

/** The same photo of the same project, once more. */
async function secondWindow(page: Page) {
  const other = await page.context().newPage();
  await other.goto(page.url());
  await expect(photo(other, name)).toBeVisible();
  await enter(other, "Color");
  return other;
}

const has = (page: Page, sliderName: string, value: string) =>
  expect(slider(page, sliderName)).toHaveAttribute("aria-valuenow", value);

const pinned = (page: Page) =>
  page.getByRole("list", { name: "Pinned versions" }).getByRole("listitem");

test("edits of both windows are kept, and each shows those of the other", async ({
  page,
}) => {
  const [first, second] = await generated(
    "sliders",
    fc.shuffledSubarray(["Exposure", "Contrast", "Shadows", "Whites"], {
      minLength: 2,
      maxLength: 2,
    }),
  );
  await openFolder(page, [fixture(name)]);
  await enter(page, "Color");
  await settled(page, name);
  const other = await secondWindow(page);

  await press(page, first!, "ArrowRight", 2);
  const value = await slider(page, first!).getAttribute("aria-valuenow");
  await has(other, first!, value!);

  await press(other, second!, "ArrowRight", 2);
  const next = await slider(other, second!).getAttribute("aria-valuenow");
  await has(page, second!, next!);
  await has(page, first!, value!);
  await expect(versions(page)).toHaveCount(3);

  await button(page, "Pin Original").click();
  await expect(pinned(other)).toHaveCount(1);

  await other.close();
  await page.reload();
  await has(page, first!, value!);
  await has(page, second!, next!);
  await expect(versions(page)).toHaveCount(3);
  await expect(pinned(page)).toHaveCount(1);
});

test("a second window takes over what is no version yet, and undo loses nothing", async ({
  page,
}) => {
  await openFolder(page, [fixture(name)]);
  await press(page, "Exposure", "ArrowRight", 2);
  const value = await slider(page, "Exposure").getAttribute("aria-valuenow");
  await settled(page, name);
  const other = await secondWindow(page);
  await has(other, "Exposure", value!);
  await expect(versions(other)).toHaveCount(2);
  await expect(versions(page)).toHaveCount(2);

  await press(other, "Exposure", "ArrowRight", 2);
  const next = await slider(other, "Exposure").getAttribute("aria-valuenow");
  await has(page, "Exposure", next!);
  await expect(versions(page)).toHaveCount(3);

  // Undo is a change like others, so it shows here too, on top of the rest.
  await button(other, "Undo").click();
  await has(other, "Exposure", value!);
  await has(page, "Exposure", value!);
  await button(other, "Redo").click();
  await has(other, "Exposure", next!);
  await has(page, "Exposure", next!);
  await expect(versions(page)).toHaveCount(5);
  await expect(versions(other)).toHaveCount(5);
});

test("stars from one window and a flag from the other are both kept", async ({
  page,
}) => {
  await openFolder(page, [fixture(name)]);
  await settled(page, name);
  const other = await secondWindow(page);

  await page.keyboard.press("3");
  await other.keyboard.press("p");

  // A third window reads what is kept, and cuts short no save of the two.
  const later = await secondWindow(page);
  await expect(async () => {
    await later.reload();
    await toAllPhotos(later);
    await expect(listedPhoto(later, name)).toHaveAccessibleDescription(
      /3 stars.*picked|picked.*3 stars/i,
    );
  }).toPass();
});
