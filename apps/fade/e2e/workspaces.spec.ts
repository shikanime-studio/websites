import type { Locator, Page } from "@playwright/test";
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

/** Drag something to a point, without letting go. */
async function drag(page: Page, what: Locator, to: { x: number; y: number }) {
  const { x, y, width, height } = (await what.boundingBox())!;
  await page.mouse.move(x + width / 2, y + height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 5 });
}
const panel = (page: Page, name: string) =>
  page.getByRole("region", { name, exact: true }).first();
const edge = (page: Page, name: string) =>
  page.getByRole("separator", { name, exact: true });

test("an edge makes panels larger, hides them, and brings them back", async ({
  page,
}) => {
  const left = edge(page, "Width of the left side");
  const widthOf = async () => (await panel(page, "Versions").boundingBox())!.width;
  const photoHeight = async () => (await photo(page, name).boundingBox())!.height;
  const before = await widthOf();
  await drag(page, left, { x: 340, y: 400 });
  await page.mouse.up();
  await expect.poll(widthOf).toBeGreaterThan(before + 50);

  await drag(page, left, { x: 5, y: 400 });
  await page.mouse.up();
  await expect(versions(page)).toHaveCount(0);

  // The keyboard does the same.
  const photos = edge(page, "Height of Photos");
  const height = await photoHeight();
  await photos.focus();
  await page.keyboard.press("Enter");
  await expect(button(page, `Select ${name}`)).toHaveCount(0);
  await expect.poll(photoHeight).toBeGreaterThan(height + 30);

  // It is remembered.
  await openFolder(page, [{ name, bytes }]);
  await expect(button(page, `Select ${name}`)).toHaveCount(0);
  await expect(versions(page)).toHaveCount(0);
  await photos.focus();
  await page.keyboard.press("Enter");
  await expect(button(page, `Select ${name}`)).toBeVisible();

  // What has no panel beside the photo opens over it.
  await page
    .getByRole("banner")
    .getByRole("button", { name: "Versions" })
    .click();
  await expect(versions(page)).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(versions(page)).toHaveCount(0);

  await left.focus();
  await page.keyboard.press("Enter");
  await expect(versions(page)).toHaveCount(1);
});

test("a panel is dragged by its title to another side", async ({ page }) => {
  const { width } = page.viewportSize()!;
  const title = panel(page, "Versions").getByRole("heading").first();
  const leftOf = async (of: string) => (await panel(page, of).boundingBox())!.x;

  // Escape leaves it where it was, and so does the photo.
  await drag(page, title, { x: width - 60, y: 100 });
  await page.keyboard.press("Escape");
  await page.mouse.up();
  await drag(page, title, { x: width / 2, y: 150 });
  await page.mouse.up();
  expect(await leftOf("Versions")).toBe(0);

  await drag(page, title, { x: width - 60, y: 100 });
  await page.mouse.up();
  await expect.poll(() => leftOf("Versions")).toBeGreaterThan(width / 2);
  await expect(edge(page, "Width of the left side")).toHaveCount(0);

  // The photos can be at a side as well, in rows.
  const photos = panel(page, "Photos").getByRole("heading");
  await drag(page, photos, { x: 40, y: 300 });
  await page.mouse.up();
  await expect.poll(() => leftOf("Photos")).toBe(0);
  await expect(button(page, `Select ${name}`)).toBeVisible();

  await openFolder(page, [{ name, bytes }]);
  await expect.poll(() => leftOf("Versions")).toBeGreaterThan(width / 2);
  await expect.poll(() => leftOf("Photos")).toBe(0);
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
