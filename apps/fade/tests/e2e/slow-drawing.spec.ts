import { expect, test } from "@playwright/test";
import { fixture, openFolder, press } from "../testings/folder";
import { slowDown } from "../testings/slow-drawing";

/** Longer than anyone waits without wondering. */
const slowly = 2500;

test("a photo that takes long to draw says so until it is drawn", async ({
  page,
}) => {
  test.slow();
  const drawLate = await slowDown(page);
  await openFolder(page, [fixture("_DSC0385.JPG")]);
  const ring = page.getByLabel("Drawing the photo");
  const photo = page.getByRole("img", { name: "_DSC0385.JPG" });
  await expect(photo.first()).toBeVisible();
  await expect(ring).toBeHidden();
  const before = await photo.first().boundingBox();

  await drawLate(slowly);
  await press(page, "Exposure", "ArrowRight", 4);
  await expect(ring).toBeVisible();
  // It lies over the page, and nothing makes room for it.
  expect(await photo.first().boundingBox()).toEqual(before);
  await expect(ring).toBeHidden({ timeout: 30_000 });
});
