import { expect, test } from "@playwright/test";
import { button, listedPhoto } from "../testings/controls";
import {
  addStep,
  enter,
  enterLibrary,
  fixture,
  openFolder,
  press,
  select,
  slider,
  tick,
  versions,
  withChosen,
} from "../testings/folder";

/** Taking the edits of one photo to others. */

const names = ["_DSC0385.JPG", "_DSC0455.JPG", "_DSC0466.JPG"] as const;

test("edits are copied to several photos at once, and can be undone", async ({
  page,
}) => {
  await openFolder(page, names.map(fixture));
  await press(page, "Exposure", "ArrowRight", 4);
  await addStep(page, "Linear gradient");
  await press(page, "Contrast", "End");
  await enter(page, "Crop");
  await button(page, "Turn right").click();
  await enter(page, "Library");
  await tick(page, names[0]);
  await withChosen(page, "Copy edits");

  // The one on screen, and all up to the last.
  await listedPhoto(page, names[2]).click({ modifiers: ["Shift"] });
  for (const name of names) {
    await expect(listedPhoto(page, name)).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  }
  await withChosen(page, "Paste edits");
  // The one that they come from has them already.
  await expect(
    page.getByRole("status", { name: "What was changed" }),
  ).toHaveText("2 of 3 photos changed");

  await enter(page, "Color");
  for (const name of names.slice(1)) {
    await select(page, name);
    await enterLibrary(page, "Info");
    // A crop is of the photo it was made for: this one still stands.
    await expect(page.getByText("584 × 876")).toBeVisible();
    await enter(page, "Color");
    await expect(button(page, "Hide Linear 1")).toBeVisible();
    await button(page, "Global").click();
    await expect(slider(page, "Exposure")).toHaveAttribute(
      "aria-valuenow",
      "0.2",
    );
    await expect(versions(page).first()).toContainText("Paste edits");
  }
  // Looking at one of them does not leave the others.
  await expect(listedPhoto(page, names[0])).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.keyboard.press("Escape");
  await expect(listedPhoto(page, names[0])).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  await button(page, "Original").click();
  await expect(button(page, "Hide Linear 1")).toHaveCount(0);
  await expect(slider(page, "Exposure")).toHaveAttribute("aria-valuenow", "0");
});

test("the keyboard copies and pastes, and the menu also the crop", async ({
  page,
}) => {
  await openFolder(page, names.map(fixture));
  await press(page, "Exposure", "ArrowRight", 2);
  await enter(page, "Crop");
  await button(page, "Turn right").click();
  await page.keyboard.press("Control+Shift+C");
  const info = await enterLibrary(page, "Info");
  await tick(page, names[1]);
  await expect(info.getByText("584 × 876")).toBeVisible();
  // The keys leave out what is made for one photo, and the menu can take it.
  await page.keyboard.press("Control+Shift+V");
  await expect(
    page.getByRole("status", { name: "What was changed" }),
  ).toHaveText("1 of 1 photos changed");
  await expect(info.getByText("584 × 876")).toBeVisible();
  await withChosen(page, "Paste with crop and spots");
  await expect(info.getByText("876 × 584")).toBeVisible();
  await enter(page, "Color");
  await expect(slider(page, "Exposure")).toHaveAttribute(
    "aria-valuenow",
    "0.1",
  );
});
