import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import {
  addStep,
  enter,
  enterLibrary,
  fixture,
  openFolder,
  openPanel,
  press,
  select,
  slider,
  tick,
  versions,
} from "./folder";

/** Taking the edits of one photo to others. */

const names = ["_DSC0385.JPG", "_DSC0455.JPG", "_DSC0466.JPG"] as const;

const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
const inFilmstrip = (page: Page, name: string) =>
  button(page, `Select ${name}`);

test("edits are copied to several photos at once, and can be undone", async ({
  page,
}) => {
  await openFolder(page, names.map(fixture));
  await press(page, "Exposure", "ArrowRight", 4);
  await addStep(page, "Linear gradient");
  await press(page, "Contrast", "End");
  await enter(page, "Frame");
  await button(page, "Turn right").click();
  await enterLibrary(page, "Copy edits");
  await expect(button(page, "Paste edits on 1 photo")).toBeDisabled();
  await button(page, "Copy edits").click();

  // The one on screen, and all up to the last.
  await inFilmstrip(page, names[2]).click({ modifiers: ["Shift"] });
  for (const name of names) {
    await expect(inFilmstrip(page, name)).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  }
  await button(page, "Paste edits on 3 photos").click();
  await expect(page.getByRole("status", { name: "Paste result" })).toHaveText(
    "Pasted on 3 photos",
  );

  await enter(page, "Color");
  for (const name of names.slice(1)) {
    await select(page, name);
    await enterLibrary(page, "Info");
    // A crop is of the photo it was made for: this one still stands.
    await expect(page.getByText("584 × 876")).toBeVisible();
    await enter(page, "Color");
    await expect(button(page, "Hide Linear 1")).toBeVisible();
    await button(page, "Exposure").click();
    await expect(slider(page, "Exposure")).toHaveAttribute(
      "aria-valuenow",
      "0.2",
    );
    await expect(versions(page).first()).toContainText("Paste edits");
  }
  // Looking at one of them does not leave the others.
  await expect(inFilmstrip(page, names[0])).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.keyboard.press("Escape");
  await expect(inFilmstrip(page, names[0])).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  await button(page, "Original").click();
  await expect(button(page, "Hide Linear 1")).toHaveCount(0);
  await expect(slider(page, "Exposure")).toHaveAttribute("aria-valuenow", "0");
});

test("the keyboard copies and pastes, with what is asked for", async ({
  page,
}) => {
  await openFolder(page, names.map(fixture));
  await press(page, "Exposure", "ArrowRight", 2);
  await enter(page, "Frame");
  await button(page, "Turn right").click();
  await page.keyboard.press("Control+Shift+C");
  await enterLibrary(page, "Copy edits");
  await openPanel(page, "Info");
  await page.getByRole("switch", { name: "Paste the crop" }).click();
  await tick(page, names[1]);
  await expect(page.getByText("584 × 876")).toBeVisible();
  await page.keyboard.press("Control+Shift+V");
  await expect(page.getByText("876 × 584")).toBeVisible();
  await enter(page, "Color");
  await expect(slider(page, "Exposure")).toHaveAttribute(
    "aria-valuenow",
    "0.1",
  );

  // Chosen one by one, and let go again.
  await enterLibrary(page, "Copy edits");
  await expect(button(page, "Paste edits on 1 photo")).toBeEnabled();
  await inFilmstrip(page, names[0]).click({ modifiers: ["Control"] });
  await expect(button(page, "Paste edits on 2 photos")).toBeEnabled();
  await inFilmstrip(page, names[0]).click({ modifiers: ["Control"] });
  await expect(button(page, "Paste edits on 1 photo")).toBeEnabled();
});
