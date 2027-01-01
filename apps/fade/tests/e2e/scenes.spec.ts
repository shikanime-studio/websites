import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { button, listedPhoto } from "../testings/controls";
import { enter, fixture, openFolder, openOnPhone } from "../testings/folder";
import { takenAt } from "../testings/taken-at";

/** A shoot that is put together by scene, by when its photos were taken. */

const street = fixture("_DSC0385.JPG");
const other = fixture("_DSC0455.JPG");
// By name they would be mixed.
const shoot = [
  takenAt(street, "a.jpg", "10:00:00"),
  takenAt(other, "b.jpg", "12:00:00"),
  takenAt(street, "c.jpg", "10:01:00"),
  takenAt(other, "d.jpg", "12:04:00"),
  takenAt(street, "e.jpg", "10:02:00"),
];

const scene = (page: Page, name: string) =>
  page.getByRole("group", { name, exact: true });

const order = (page: Page) =>
  page
    .getByRole("group", { name: "All photos" })
    .locator("[data-photo]")
    .evaluateAll((photos) =>
      photos
        .map((photo) => ({
          name: photo.getAttribute("data-photo"),
          ...{ x: photo.getBoundingClientRect().x },
          ...{ y: photo.getBoundingClientRect().y },
        }))
        .sort((a, b) => a.y - b.y || a.x - b.x)
        .map(({ name }) => name),
    );

test("a shoot is put together by scene, and the scenes can be changed", async ({
  page,
}) => {
  await openFolder(page, shoot);
  await enter(page, "Library");
  await expect.poll(() => order(page)).toEqual(shoot.map(({ name }) => name));
  await button(page, "Order").click();
  await page.getByRole("menuitemcheckbox", { name: "Group by scene" }).click();
  await page.keyboard.press("Escape");

  await expect(scene(page, "Scene 1")).toContainText("3 photos");
  await expect(scene(page, "Scene 2")).toContainText("2 photos");
  await expect
    .poll(() => order(page))
    .toEqual(["a.jpg", "c.jpg", "e.jpg", "b.jpg", "d.jpg"]);

  // All of a scene with one press, and back.
  const tick = page.getByRole("checkbox", {
    name: "Choose the photos of Scene 1",
  });
  await tick.click();
  await expect(tick).toBeChecked();
  await expect(listedPhoto(page, "e.jpg")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(listedPhoto(page, "b.jpg")).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  await tick.click();
  await expect(tick).not.toBeChecked();

  // A name, which stays.
  await button(page, "More for Scene 2").click();
  await page.getByRole("menuitem", { name: "Rename" }).click();
  const field = page.getByRole("textbox", { name: "Name of the scene" });
  await field.fill("On the stairs");
  await field.press("Enter");
  await expect(scene(page, "On the stairs")).toBeVisible();
  await page.reload();
  await expect(scene(page, "On the stairs")).toContainText("2 photos");

  // Another one from here, and together again.
  await listedPhoto(page, "c.jpg").click({ button: "right" });
  await page.getByRole("menuitem", { name: "Start a scene here" }).click();
  await expect(scene(page, "Scene 2")).toContainText("2 photos");
  await expect(scene(page, "On the stairs")).toBeVisible();
  await button(page, "More for Scene 2").click();
  await page
    .getByRole("menuitem", { name: "Join with the scene before" })
    .click();
  await expect(scene(page, "Scene 1")).toContainText("3 photos");
});

test.describe("on a phone", () => {
  test.use({
    viewport: { width: 360, height: 740 },
    ...{ hasTouch: true, isMobile: true },
  });

  test("the filter has the scenes, and a finger ticks one", async ({
    page,
  }) => {
    await openFolder(page, shoot);
    await openOnPhone(page, "Library");
    await button(page, "Filter").tap();
    await button(page, "Group by scene").tap();
    await page.keyboard.press("Escape");
    await expect(scene(page, "Scene 2")).toBeVisible();
    await page
      .getByRole("checkbox", { name: "Choose the photos of Scene 2" })
      .tap();
    await expect(listedPhoto(page, "d.jpg")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    const width = await page.evaluate(
      () => document.documentElement.scrollWidth,
    );
    expect(width).toBeLessThanOrEqual(360);
  });
});
