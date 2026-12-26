import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import {
  colorsAt,
  enter,
  fixture,
  openFolder,
  photo,
  press,
  slider,
  versions,
} from "./folder";

/** Going from one workspace to another, and editing in branches. */

const { name, bytes } = fixture("_DSC0385.JPG");
const middle = [[0.5, 0.36], [0.45, 0.5]] as const;

const button = (page: Page, label: string) =>
  page.getByRole("button", { name: label, exact: true });
/** The steps from left to right, as they are called. */
const steps = (page: Page) =>
  page
    .getByRole("list", { name: "Graph" })
    .getByRole("listitem")
    .evaluateAll((items) =>
      items
        .map((item) => ({
          x: item.getBoundingClientRect().x,
          y: item.getBoundingClientRect().y,
          label:
            item.querySelector("[aria-pressed]")?.getAttribute("aria-label") ??
            "Photo",
        }))
        .sort((a, b) => a.x - b.x || a.y - b.y)
        .map(({ label }) => label),
    );

test.beforeEach(async ({ page }) => {
  test.setTimeout(90000);
  await openFolder(page, [{ name, bytes }]);
});

test("each workspace has its own tools, around the same photo", async ({
  page,
}) => {
  const stage = page.getByRole("group", { name: /^Photo/ });
  await stage.evaluate((element) => element.setAttribute("data-kept", "yes"));
  await button(page, "Add radial").click();
  await page.keyboard.press("z");
  await expect(button(page, "Fit")).toBeVisible();

  await enter(page, "Effects");
  await expect(slider(page, "Exposure")).toHaveCount(0);
  await expect(slider(page, "Dehaze")).toBeVisible();
  await expect(button(page, "Radial 1")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await enter(page, "Library");
  await expect(page.getByText("584 × 876")).toBeVisible();
  await expect(page.getByRole("region", { name: "Steps" })).toHaveCount(0);
  await expect(button(page, "Fit")).toBeVisible();
  // It was never taken away and put back.
  await expect(stage).toHaveAttribute("data-kept", "yes");

  await page.goBack();
  await expect(slider(page, "Dehaze")).toBeVisible();
  await expect(page).toHaveURL(/workspace=effects/);
});

test("leaving Frame ends the crop", async ({ page }) => {
  await enter(page, "Frame");
  await button(page, "Crop photo").click();
  const frame = page.getByRole("img", { name: "Crop frame" });
  await expect(frame).toBeVisible();
  await enter(page, "Color");
  await expect(frame).toHaveCount(0);
});

test("panels are switched on and off, which is remembered", async ({
  page,
}) => {
  const panels = page.getByRole("group", { name: "Panels" });
  const toggle = (label: string) => panels.getByRole("button", { name: label });
  const before = (await photo(page, name).boundingBox())!.height;
  await expect(versions(page)).toHaveCount(1);
  for (const label of ["Versions", "Steps", "Photos"]) {
    await toggle(label).click();
    await expect(toggle(label)).toHaveAttribute("aria-pressed", "false");
  }
  await expect(versions(page)).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Steps" })).toHaveCount(0);
  await expect(button(page, `Select ${name}`)).toHaveCount(0);
  await expect
    .poll(async () => (await photo(page, name).boundingBox())!.height)
    .toBeGreaterThan(before + 50);

  await openFolder(page, [{ name, bytes }]);
  await expect(toggle("Steps")).toHaveAttribute("aria-pressed", "false");
  await toggle("Steps").click();
  await expect(page.getByRole("region", { name: "Steps" })).toBeVisible();

  // What has no panel beside the photo opens over it.
  await page
    .getByRole("banner")
    .getByRole("button", { name: "Versions" })
    .click();
  await expect(versions(page)).toHaveCount(1);
});

test("edits split in branches, blend, move, and join again", async ({
  page,
}) => {
  const seen = () => colorsAt(page, name, middle);
  const original = await seen();
  await button(page, "Add radial").click();
  await press(page, "Exposure", "ArrowRight", 10);
  await expect.poll(seen).not.toEqual(original);
  const alone = await seen();

  await button(page, "Split").click();
  await expect.poll(() => steps(page)).toEqual([
    ...["Photo", "Global", "Radial 1", "Empty branch", "Split 1: Add"],
  ]);
  // Nothing is chosen that these could change.
  await expect(slider(page, "Exposure")).toHaveCount(0);
  await button(page, "Add radial").click();
  await press(page, "Exposure", "ArrowRight", 10);
  await expect.poll(seen).not.toEqual(alone);

  // Two branches that do the same are, at their lightest, one of them.
  await button(page, "Split 1: Add").click();
  await page.getByRole("combobox", { name: "Blend" }).click();
  await page.getByRole("option", { name: "Lighten" }).click();
  await expect(button(page, "Split 1: Lighten")).toBeVisible();
  await expect.poll(seen).toEqual(alone);

  await button(page, "Hide Split 1").click();
  await expect.poll(seen).toEqual(original);
  await button(page, "Show Split 1").click();

  // Out of its branch, which can then be removed.
  await button(page, "Radial 2").click();
  await button(page, "Move later").click();
  await expect.poll(() => steps(page)).toEqual([
    ...["Photo", "Global", "Radial 1", "Empty branch", "Split 1: Lighten"],
    "Radial 2",
  ]);
  await button(page, "Empty branch").click();
  await button(page, "Remove branch").click();
  await expect.poll(() => steps(page)).toEqual([
    ...["Photo", "Global", "Radial 1", "Radial 2"],
  ]);

  await button(page, "Original").click();
  await expect.poll(seen).toEqual(original);
  await expect.poll(() => steps(page)).toEqual(["Photo", "Global"]);
});
