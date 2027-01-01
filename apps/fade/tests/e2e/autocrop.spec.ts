import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { button } from "../testings/controls";
import {
  choose,
  enter,
  fixture,
  groupTab,
  leavePlugins,
  openFolder,
  openOnPhone,
  openPlugins,
  photo,
  press,
  slider,
  versions,
} from "../testings/folder";
import { leaning } from "../testings/leaning";

/** Photos that are straightened and cropped by what is in them. */

/** Two people before a wall with upright lines, in a wide photo. */
const two = fixture("two-people.jpg");
const plain = fixture("_DSC0455.JPG");

const section = (page: Page) =>
  page.getByRole("status", { name: "Crop result" });
const angle = async (page: Page) =>
  Number(await slider(page, "Straighten").getAttribute("aria-valuenow"));
/** What the crop leaves, as it is written over the sliders. */
async function shape(page: Page) {
  const text = await page
    .getByText(/^\d+ × \d+$/)
    .first()
    .textContent();
  const [width = 0, height = 0] = text!.split(" × ").map(Number);
  return width / height;
}

test("chosen photos are straightened and cropped, each in its own way", async ({
  page,
}) => {
  // In the order of their names: the first one is on screen.
  await openFolder(page, [
    plain,
    await leaning(two, "left.jpg", -4),
    await leaning(two, "right.jpg", 3),
  ]);
  await enter(page, "Library");
  await page.keyboard.press("Control+a");
  // The tools are beside all photos too.
  await groupTab(page, "Frame").click();
  await button(page, "Level").focus();
  await page.keyboard.press("Enter");
  await expect(section(page)).toHaveText("Cropped 3 photos", {
    timeout: 120_000,
  });
  // A keyboard isn't left without a place.
  await expect(button(page, "Level")).toBeFocused();
  await choose(page, "Shape", "4:5");
  await enter(page, "Frame");
  // The row of photos shows what is left of each.
  const small = page.getByRole("img", { name: "left.jpg" });
  const ratio = () =>
    small.evaluate((image) =>
      image instanceof HTMLImageElement
        ? image.naturalWidth / image.naturalHeight
        : 0,
    );
  await expect.poll(ratio).toBeCloseTo(4 / 5, 1);

  const straightened = { "left.jpg": 4, "_DSC0455.JPG": 0, "right.jpg": -3 };
  for (const [name, turned] of Object.entries(straightened)) {
    await page.getByRole("button", { name: `Select ${name}` }).click();
    await expect(photo(page, name)).toBeVisible();
    await expect.poll(() => shape(page)).toBeCloseTo(4 / 5, 1);
    await expect
      .poll(async () => Math.abs((await angle(page)) - turned))
      .toBeLessThan(1);
  }
});

test("the framing is what the photo shows, and keeps to a new shape", async ({
  page,
}) => {
  await openFolder(page, [two]);
  await enter(page, "Frame");
  const framing = page.getByRole("combobox", { name: "Framing" });
  await expect(framing).toHaveText("Whole photo");
  await choose(page, "Framing", "To the waist");
  for (const wanted of ["4:5", "1:1", "2:3"]) {
    await choose(page, "Shape", wanted);
    const [across = 1, down = 1] = wanted.split(":").map(Number);
    await expect.poll(() => shape(page)).toBeCloseTo(across / down, 1);
    await expect(framing).toHaveText("To the waist");
  }
  // By hand it is nobody's framing any more.
  await button(page, "More settings").click();
  await press(page, "Crop top", "ArrowRight", 1);
  await expect(framing).toHaveText("Custom");
  // The version before says what it was.
  await versions(page).nth(1).getByRole("button").first().click();
  await expect(framing).toHaveText("To the waist");
});

test("the framing is grey without people, and says why", async ({ page }) => {
  await openFolder(page, [plain]);
  await openPlugins(page);
  await page.getByRole("switch", { name: "People", exact: true }).click();
  await leavePlugins(page);
  await enter(page, "Frame");
  const close = page.getByRole("combobox", { name: "Framing" });
  await expect(close).toBeDisabled();
  await expect(close).toHaveAccessibleDescription(
    "Finding people is switched off in Settings.",
  );
});

test.describe("on a phone", () => {
  test.use({
    viewport: { width: 360, height: 740 },
    ...{ hasTouch: true, isMobile: true },
  });

  test("the photo on screen is cropped to its people", async ({ page }) => {
    await openFolder(page, [two]);
    await openOnPhone(page, "Frame");
    const whole = await shape(page);
    await choose(page, "Framing", "Face");
    await expect
      .poll(() => shape(page), { timeout: 120_000 })
      .not.toBeCloseTo(whole, 1);
    await expect(page.getByRole("combobox", { name: "Framing" })).toHaveText(
      "Face",
    );
  });
});
