import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { fixture, openFolder, press } from "../testings/folder";

/** Longer than anyone waits without wondering. */
const slowly = 2500;

/** From when it is called, a drawing starts late, as on a slow device. */
async function slowDown(page: Page) {
  await page.addInitScript(() => {
    const state = { late: 0 };
    Object.assign(window, { slowDown: (late: number) => (state.late = late) });
    const post = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function (
      this: Worker,
      ...args: Parameters<typeof post>
    ) {
      const isDrawing = JSON.stringify(args[0]).includes('"tag":"render"');
      const send = () => post.apply(this, args);
      if (isDrawing && state.late > 0) setTimeout(send, state.late);
      else send();
    } as typeof post;
  });
  return (late: number) =>
    page.evaluate(
      (late) =>
        (window as unknown as { slowDown: (late: number) => void }).slowDown(
          late,
        ),
      late,
    );
}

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
