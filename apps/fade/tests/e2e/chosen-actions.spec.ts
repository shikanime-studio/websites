import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { button, graph } from "../testings/controls";
import { filtered } from "../testings/filtered";
import {
  enter,
  fixture,
  openFolder,
  openPhoto,
  press,
  slider,
  tick,
  versions,
  withChosen,
} from "../testings/folder";

/** What the photos that are ticked can take from one of them, without a tool. */

const names = ["_DSC0385.JPG", "_DSC0455.JPG", "_DSC0466.JPG"] as const;
const changed = (page: Page) =>
  page.getByRole("status", { name: "What was changed" });
const undo = "Undo the last change to several photos";

/** Ticks these, the one that the others go by first. */
async function tickAll(page: Page, some: readonly string[]) {
  for (const name of some) await tick(page, name);
}

test("the edits of a photo go to the ticked ones, with its crop if wanted", async ({
  page,
}) => {
  await openFolder(page, names.map(fixture));
  await press(page, "Exposure", "ArrowRight", 4);
  await enter(page, "Frame");
  await button(page, "Turn right").click();
  await enter(page, "Library");
  await tickAll(page, names.slice(0, 1));
  await withChosen(page, "Copy edits");
  await tickAll(page, names.slice(1));
  await withChosen(page, "Paste edits");
  await expect(changed(page)).toHaveText("2 of 3 photos changed");
  await withChosen(page, undo);
  await expect(changed(page)).toHaveText("Undone on 2 of 2 photos");

  await withChosen(page, "Paste with crop and spots");
  await expect(changed(page)).toHaveText("2 of 3 photos changed");
  await page.keyboard.press("Escape");
  await openPhoto(page, names[1]);
  await enter(page, "Color");
  await expect(slider(page, "Exposure")).toHaveAttribute(
    "aria-valuenow",
    "0.2",
  );
  const canvas = page.locator(`canvas[aria-label="${names[1]}"]`);
  await expect
    .poll(async () => {
      const { width, height } = (await canvas.boundingBox())!;
      return width > height;
    })
    .toBe(true);
});

test("the ticked photos take the colors of the first, and give them back", async ({
  page,
}) => {
  await page.goto("/");
  const street = fixture(names[0]);
  const dark = await filtered(
    page,
    street,
    "_DSC0386.jpg",
    "brightness(0.7) sepia(0.3)",
  );
  await openFolder(page, [street, dark]);
  await enter(page, "Library");
  await tickAll(page, [street.name]);
  const more = button(page, "More for the chosen photos");
  await more.click();
  await expect(
    page.getByRole("menuitem", { name: "Match colors" }),
  ).toBeDisabled();
  await page.keyboard.press("Escape");
  await tickAll(page, [dark.name]);
  await withChosen(page, "Match colors");
  await expect(changed(page)).toHaveText("1 of 1 photo changed", {
    timeout: 120_000,
  });
  await page.keyboard.press("Escape");
  await openPhoto(page, dark.name);
  await enter(page, "Color");
  await expect(graph(page)).toContainText("Match colors");
  await expect(versions(page)).toHaveCount(2);
});
