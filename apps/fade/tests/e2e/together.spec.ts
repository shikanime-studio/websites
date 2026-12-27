import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import {
  enter,
  fixture,
  openFolder,
  photo,
  press,
  select,
  slider,
  versions,
} from "./folder";

/** Choosing several photos, and editing them as one. */

const names = ["_DSC0385.JPG", "_DSC0455.JPG", "_DSC0466.JPG"] as const;

const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
const thumbnail = (page: Page, name: string) => button(page, `Select ${name}`);
const bar = (page: Page) => page.getByRole("group", { name: "Chosen photos" });
const result = (page: Page) =>
  page.getByRole("status", { name: "What was changed" });
const undo = (page: Page) =>
  button(page, "Undo the last change to several photos");

test.describe("with a mouse and keys", () => {
  test("one drag changes all chosen photos, and one press undoes it", async ({
    page,
  }) => {
    await openFolder(page, names.map(fixture));
    await expect(bar(page)).toHaveCount(0);
    await page.keyboard.press("Control+a");
    await expect(bar(page)).toContainText("3 photos chosen");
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

  test("a masked step goes along, and a crop does not", async ({ page }) => {
    await openFolder(page, names.map(fixture));
    await thumbnail(page, names[1]).click({ modifiers: ["Control"] });
    await expect(bar(page)).toContainText("2 photos chosen");
    await button(page, "Add linear").click();
    await press(page, "Contrast", "End");
    await expect(result(page)).toHaveText("2 of 2 photos changed");
    await enter(page, "Frame");
    await button(page, "Turn right").click();

    await select(page, names[1]);
    await expect(button(page, "Hide Linear 1")).toBeVisible();
    await button(page, "Linear 1").click();
    await expect(slider(page, "Contrast")).toHaveAttribute(
      "aria-valuenow",
      "1",
    );
    await enter(page, "Library");
    await expect(page.getByText("584 × 876")).toBeVisible();

    // The third was not chosen, and going to it leaves the others.
    await enter(page, "Color");
    await select(page, names[2]);
    await expect(bar(page)).toHaveCount(0);
    await expect(button(page, "Hide Linear 1")).toHaveCount(0);
  });

  test("editing together can be switched off", async ({ page }) => {
    await openFolder(page, names.map(fixture));
    await page.keyboard.press("Control+a");
    await page.getByRole("switch", { name: "Edit together" }).click();
    await press(page, "Exposure", "ArrowRight", 4);
    // The arrows go from one chosen photo to the next.
    await thumbnail(page, names[0]).focus();
    await page.keyboard.press("ArrowRight");
    await expect(photo(page, names[1])).toBeVisible();
    await expect(slider(page, "Exposure")).toHaveAttribute(
      "aria-valuenow",
      "0",
    );
    await page.keyboard.press("Escape");
    await expect(bar(page)).toHaveCount(0);
  });
});

test.describe("on a phone", () => {
  test.use({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });

  const tab = (page: Page, name: string) =>
    page
      .getByRole("navigation", { name: "Workspaces" })
      .getByRole("button", { name });

  test("photos are chosen with a finger, and edited as one", async ({
    page,
  }) => {
    await openFolder(page, names.map(fixture));
    await tab(page, "Library").tap();
    await button(page, "Choose several").tap();
    await expect(bar(page)).toContainText("1 photo chosen");
    await thumbnail(page, names[2]).tap();
    await expect(bar(page)).toContainText("2 photos chosen");
    await expect(thumbnail(page, names[2])).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    await tab(page, "Color").tap();
    await expect(bar(page)).toContainText("2 photos chosen");
    await press(page, "Exposure", "ArrowRight", 4);
    await expect(result(page)).toHaveText("2 of 2 photos changed");
    await undo(page).tap();
    await expect(result(page)).toHaveText("Undone on 2 of 2 photos");
    await expect(slider(page, "Exposure")).toHaveAttribute(
      "aria-valuenow",
      "0",
    );
    await button(page, "Done").tap();
    await expect(bar(page)).toHaveCount(0);
  });

  test("a finger that stays on a photo starts choosing there", async ({
    page,
  }) => {
    await openFolder(page, names.map(fixture));
    await tab(page, "Library").tap();
    const client = await page.context().newCDPSession(page);
    const hold = async (name: string) => {
      const { x, y, width, height } = (await thumbnail(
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
    await thumbnail(page, names[0]).tap();
    await expect(bar(page)).toContainText("2 photos chosen");
  });
});
