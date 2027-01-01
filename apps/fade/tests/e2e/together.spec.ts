import type { Locator, Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { button, listedPhoto } from "../testings/controls";
import {
  addStep,
  enter,
  enterLibrary,
  fixture,
  openFolder,
  openOnPhone,
  photo,
  press,
  select,
  slider,
  versions,
} from "../testings/folder";

/** Choosing several photos, and editing them as one. */

const names = ["_DSC0385.JPG", "_DSC0455.JPG", "_DSC0466.JPG"] as const;

const tick = (page: Page, name: string) =>
  page.getByRole("checkbox", { name: `Choose ${name}` });
const bar = (page: Page) => page.getByRole("group", { name: "Chosen photos" });
const result = (page: Page) =>
  page.getByRole("status", { name: "What was changed" });
const undo = (page: Page) =>
  button(page, "Undo the last change to several photos");

/** How light a drawing is, from 0 to 255; nothing while there is none. */
const lightOf = (drawing: Locator) =>
  drawing.evaluateAll(([canvas]) => {
    if (!(canvas instanceof HTMLCanvasElement) || canvas.width === 0) return 0;
    const { data } = canvas
      .getContext("2d")!
      .getImageData(0, 0, canvas.width, canvas.height);
    return data.reduce((sum, value) => sum + value, 0) / data.length;
  });

test.describe("with a mouse and keys", () => {
  test("one drag changes all chosen photos, and one press undoes it", async ({
    page,
  }) => {
    await openFolder(page, names.map(fixture));
    await expect(bar(page)).toHaveCount(0);
    await page.keyboard.press("Control+a");
    await expect(bar(page)).toContainText("3 photos chosen");
    await expect(bar(page)).toContainText("Edits go to all of them");
    await expect(undo(page)).toBeDisabled();

    await press(page, "Exposure", "ArrowRight", 4);
    await expect(result(page)).toHaveText("3 of 3 photos changed");
    for (const name of [names[2], names[1]]) {
      await select(page, name);
      await expect(photo(page, name)).toBeVisible();
      await expect(slider(page, "Exposure")).toHaveAttribute(
        "aria-valuenow",
        "0.2",
      );
      await expect(versions(page)).toHaveCount(2);
    }
    await expect(bar(page)).toContainText("3 photos chosen");

    await undo(page).click();
    await expect(result(page)).toHaveText("Undone on 3 of 3 photos");
    await expect(undo(page)).toBeDisabled();
    for (const name of names) {
      await select(page, name);
      await expect(photo(page, name)).toBeVisible();
      await expect(slider(page, "Exposure")).toHaveAttribute(
        "aria-valuenow",
        "0",
      );
    }
  });

  test("the small pictures of changed photos have their edits", async ({
    page,
  }) => {
    await openFolder(page, names.map(fixture));
    await enter(page, "Library");
    const edited = (name: string) => listedPhoto(page, name).locator("canvas");
    await expect(listedPhoto(page, names[1]).getByRole("img")).toBeVisible();
    await expect(edited(names[1])).toHaveCount(0);
    await tick(page, names[1]).click();
    await tick(page, names[2]).click();

    await enter(page, "Color");
    await press(page, "Exposure", "End");
    await expect(result(page)).toHaveText("2 of 2 photos changed");
    await enter(page, "Library");
    for (const name of [names[1], names[2]]) {
      await expect.poll(() => lightOf(edited(name))).toBeGreaterThan(200);
    }
    await expect(edited(names[0])).toHaveCount(0);
  });

  test("photos are chosen by their ticks, and no others are", async ({
    page,
  }) => {
    await openFolder(page, names.map(fixture));
    await enter(page, "Library");
    // The first is on screen, and was not ticked.
    await tick(page, names[1]).click();
    await expect(bar(page)).toContainText("1 photo chosen");
    await expect(tick(page, names[0])).not.toBeChecked();
    await tick(page, names[2]).click();
    await expect(bar(page)).toContainText("2 photos chosen");

    // In the row, a press goes to a photo, and its tick takes it out.
    await enter(page, "Color");
    await listedPhoto(page, names[1]).click();
    await expect(photo(page, names[1])).toBeVisible();
    await expect(bar(page)).toContainText("2 photos chosen");
    await tick(page, names[1]).click();
    await expect(bar(page)).toContainText("1 photo chosen");
    await tick(page, names[2]).click();
    await expect(bar(page)).toHaveCount(0);

    // There it shows for who points at a photo.
    await listedPhoto(page, names[0]).hover();
    await expect(tick(page, names[0])).toHaveCSS("opacity", "1");
    await listedPhoto(page, names[0]).click();
    await expect(photo(page, names[0])).toBeVisible();
    const placeOf = () => photo(page, names[0]).boundingBox();
    const before = await placeOf();
    await tick(page, names[0]).click();
    await expect(bar(page)).toContainText("1 photo chosen");
    // The bar is over the photo, which stays as it is.
    expect(await placeOf()).toEqual(before);
    const height = (await bar(page).boundingBox())!.height;
    await tick(page, names[1]).click();
    await expect(bar(page)).toContainText("Edits go to all of them");
    expect((await bar(page).boundingBox())!.height).toBe(height);
  });

  test("a masked step goes along, and a crop does not", async ({ page }) => {
    await openFolder(page, names.map(fixture));
    await listedPhoto(page, names[1]).click({ modifiers: ["Control"] });
    await expect(bar(page)).toContainText("2 photos chosen");
    await addStep(page, "Linear gradient");
    await press(page, "Contrast", "End");
    await expect(result(page)).toHaveText("2 of 2 photos changed");
    await enter(page, "Frame");
    await button(page, "Turn right").click();

    await select(page, names[1]);
    await expect(button(page, "Hide Linear 1")).toBeVisible();
    await button(page, "Linear 1").click();
    await enter(page, "Color");
    await expect(slider(page, "Contrast")).toHaveAttribute(
      "aria-valuenow",
      "1",
    );
    await enterLibrary(page, "Info");
    await expect(page.getByText("584 × 876")).toBeVisible();

    // The third was not chosen, and going to it leaves the others.
    await enter(page, "Color");
    await select(page, names[2]);
    await expect(bar(page)).toHaveCount(0);
    await expect(button(page, "Hide Linear 1")).toHaveCount(0);
  });

  test("once the choice ends, an edit is for one photo", async ({ page }) => {
    await openFolder(page, names.map(fixture));
    await page.keyboard.press("Control+a");
    await page.keyboard.press("Escape");
    await expect(bar(page)).toHaveCount(0);
    await press(page, "Exposure", "ArrowRight", 4);
    await listedPhoto(page, names[0]).focus();
    await page.keyboard.press("ArrowRight");
    await expect(photo(page, names[1])).toBeVisible();
    await expect(slider(page, "Exposure")).toHaveAttribute(
      "aria-valuenow",
      "0",
    );
  });
});

test.describe("on a phone", () => {
  test.use({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });

  test("photos are chosen with a finger, and edited as one", async ({
    page,
  }) => {
    await openFolder(page, names.map(fixture));
    await openOnPhone(page, "Library");
    await tick(page, names[0]).tap();
    await expect(bar(page)).toContainText("1 photo chosen");
    await tick(page, names[2]).tap();
    await expect(bar(page)).toContainText("2 photos chosen");
    // The rest of the photo does the same from then on.
    await listedPhoto(page, names[1]).tap();
    await expect(bar(page)).toContainText("3 photos chosen");
    await tick(page, names[1]).tap();
    await expect(bar(page)).toContainText("2 photos chosen");
    await expect(tick(page, names[1])).not.toBeChecked();
    await expect(listedPhoto(page, names[2])).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    await openOnPhone(page, "Color");
    await expect(bar(page)).toContainText("2 photos chosen");
    await press(page, "Exposure", "ArrowRight", 4);
    await expect(result(page)).toHaveText("2 of 2 photos changed");
    await undo(page).tap();
    await expect(result(page)).toHaveText("Undone on 2 of 2 photos");
    await expect(slider(page, "Exposure")).toHaveAttribute(
      "aria-valuenow",
      "0",
    );
    await button(page, "Unselect all").tap();
    await expect(bar(page)).toHaveCount(0);

    // A tap on the last one that is ticked ends it too.
    await openOnPhone(page, "Library");
    await tick(page, names[0]).tap();
    await expect(bar(page)).toContainText("1 photo chosen");
    await listedPhoto(page, names[0]).tap();
    await expect(bar(page)).toHaveCount(0);
    await expect(tick(page, names[0])).not.toBeChecked();
  });

  test("a finger that stays on a photo starts choosing there", async ({
    page,
  }) => {
    await openFolder(page, names.map(fixture));
    await openOnPhone(page, "Library");
    const client = await page.context().newCDPSession(page);
    const hold = async (name: string) => {
      const { x, y, width, height } = (await listedPhoto(
        page,
        name,
      ).boundingBox())!;
      const point = { x: x + width / 2, y: y + height / 2 };
      await client.send("Input.dispatchTouchEvent", {
        ...{ type: "touchStart", touchPoints: [point] },
      });
      await page.waitForTimeout(700);
      await client.send("Input.dispatchTouchEvent", {
        ...{ type: "touchEnd", touchPoints: [] },
      });
    };
    await hold(names[0]);
    await expect(bar(page)).toContainText("1 photo chosen");
    // The next one takes all between them as well.
    await hold(names[2]);
    await expect(bar(page)).toContainText("3 photos chosen");
    await listedPhoto(page, names[0]).tap();
    await expect(bar(page)).toContainText("2 photos chosen");
  });
});
