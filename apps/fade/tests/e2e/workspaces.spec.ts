import type { Locator, Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import {
  colorsAt,
  enter,
  fixture,
  groupButton,
  openFolder,
  photo,
  press,
  slider,
  versions,
} from "./folder";

/** Going from one workspace to another, and editing in branches. */

const { name, bytes } = fixture("_DSC0385.JPG");
const middle = [
  [0.5, 0.36],
  [0.45, 0.5],
] as const;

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
  await openFolder(page, [{ name, bytes }]);
});

test("every tool is beside one photo, in groups that fold", async ({
  page,
}) => {
  const stage = page.getByRole("group", { name: /^Photo/ });
  await stage.evaluate((element) => element.setAttribute("data-kept", "yes"));
  await button(page, "Add radial").click();
  await page.keyboard.press("z");
  await expect(button(page, "Fit")).toBeVisible();

  await expect(slider(page, "Dehaze")).toHaveCount(0);
  await groupButton(page, "Effects").click();
  await expect(slider(page, "Dehaze")).toBeVisible();
  await expect(slider(page, "Exposure")).toBeVisible();
  // Where the step goes is asked once, and not in each group.
  await expect(slider(page, "Center X")).toHaveCount(1);
  await groupButton(page, "Color").click();
  await expect(slider(page, "Exposure")).toHaveCount(0);
  await expect(button(page, "Fit")).toBeVisible();
  // It was never taken away and put back.
  await expect(stage).toHaveAttribute("data-kept", "yes");

  // It is remembered.
  await openFolder(page, [{ name, bytes }]);
  await expect(slider(page, "Dehaze")).toBeVisible();
  await expect(slider(page, "Exposure")).toHaveCount(0);
});

test("the Library has all photos, and one opens in Edit", async ({ page }) => {
  const other = fixture("_DSC0455.JPG");
  await openFolder(page, [{ name, bytes }, other]);
  await enter(page, "Library");
  const photos = page.getByRole("group", { name: "All photos" });
  await expect(photos.getByRole("button")).toHaveCount(2);
  await expect(page.getByText("584 × 876")).toBeVisible();
  await expect(page.getByRole("region", { name: "Steps" })).toHaveCount(0);

  await button(page, `Select ${other.name}`).dblclick();
  await expect(photo(page, other.name)).toBeVisible();
  await expect(slider(page, "Exposure")).toBeVisible();
  await page.goBack();
  await expect(photos).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await expect(button(page, `Select ${name}`)).toHaveAttribute(
    "aria-current",
    "true",
  );
});

test("addresses of the five workspaces lead to the same tools", async ({
  page,
}) => {
  const at = (workspace: string) =>
    openFolder(page, [{ name, bytes }], `/?workspace=${workspace}`);
  await at("effects");
  await expect(slider(page, "Dehaze")).toBeVisible();
  await at("frame");
  await expect(button(page, "Crop photo")).toBeVisible();
  // The folder opens by itself, and the export lies over it.
  await page.goto("/?workspace=export");
  const dialog = page.getByRole("dialog", { name: "Export" });
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(page).not.toHaveURL(/export/);
});

test("folding Frame ends the crop, and so does leaving", async ({ page }) => {
  await enter(page, "Frame");
  await button(page, "Crop photo").click();
  const frame = page.getByRole("img", { name: "Crop frame" });
  await expect(frame).toBeVisible();
  await groupButton(page, "Frame").click();
  await expect(frame).toHaveCount(0);
  await groupButton(page, "Frame").click();
  await button(page, "Crop photo").click();
  await expect(frame).toBeVisible();
  await enter(page, "Library");
  await enter(page, "Color");
  await expect(photo(page, name)).toBeVisible();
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
  const widthOf = async () =>
    (await panel(page, "Versions").boundingBox())!.width;
  const photoHeight = async () =>
    (await photo(page, name).boundingBox())!.height;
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

  // The sheet gives the focus back once it is gone.
  await expect(
    page.getByRole("banner").getByRole("button", { name: "Versions" }),
  ).toBeFocused();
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

test("panels stay where they were, and so does one that is not there", async ({
  page,
}) => {
  const read = () =>
    page.evaluate(() => JSON.parse(localStorage.getItem("fade-settings")!));
  await page.evaluate(() => {
    const settings = {
      panels: { versions: false, future: true },
      arrangement: {
        left: ["future", "scopes", "versions"],
        right: ["tools"],
        bottom: ["photos", "steps"],
      },
    };
    localStorage.setItem("fade-settings", JSON.stringify(settings));
  });
  await openFolder(page, [{ name, bytes }]);

  const inDock = (dock: string) =>
    page
      .locator(`[data-dock="${dock}"] [data-panel]`)
      .evaluateAll((all) => all.map((one) => one.getAttribute("data-panel")));
  await expect.poll(() => inDock("left")).toEqual(["scopes"]);
  expect(await inDock("bottom")).toEqual(["photos", "steps"]);
  expect(await inDock("right")).toEqual(["tools"]);

  const photos = panel(page, "Photos").getByRole("heading");
  await drag(page, photos, { x: 40, y: 700 });
  await page.mouse.up();
  await expect.poll(() => inDock("left")).toEqual(["scopes", "photos"]);
  expect((await read()).arrangement).toEqual({
    left: ["future", "scopes", "versions", "photos"],
    right: ["tools"],
    bottom: ["steps"],
  });
  expect((await read()).panels).toMatchObject({ future: true });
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
  await expect
    .poll(() => steps(page))
    .toEqual([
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
  await expect
    .poll(() => steps(page))
    .toEqual([
      ...["Photo", "Global", "Radial 1", "Empty branch", "Split 1: Lighten"],
      "Radial 2",
    ]);
  await button(page, "Empty branch").click();
  await button(page, "Remove branch").click();
  await expect
    .poll(() => steps(page))
    .toEqual([...["Photo", "Global", "Radial 1", "Radial 2"]]);

  await button(page, "Original").click();
  await expect.poll(seen).toEqual(original);
  await expect.poll(() => steps(page)).toEqual(["Photo", "Global"]);
});
