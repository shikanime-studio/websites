import type { Locator, Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import {
  enter,
  fixture,
  groupTab,
  openFolder,
  photo,
  press,
  search,
  slider,
  versions,
} from "./folder";

/** Finding and doing things by their name, without a mouse. */

const names = ["_DSC0385.JPG", "_DSC0455.JPG"] as const;

test.beforeEach(async ({ page }) => {
  await openFolder(page, names.map(fixture));
});

test("a slider is found in any workspace, and set by typing", async ({
  page,
}) => {
  await search(page, "exposure 0.5");
  await expect(slider(page, "Exposure")).toHaveAttribute(
    "aria-valuenow",
    "0.5",
  );
  await expect(versions(page).first()).toContainText("Exposure 0.50");

  // In another workspace, ready for the arrow keys.
  await search(page, "dehaze");
  await expect(slider(page, "Dehaze")).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(slider(page, "Dehaze")).not.toHaveAttribute(
    "aria-valuenow",
    "0",
  );

  // One of a group that is not on screen.
  await search(page, "mixer blue saturation");
  await expect(groupTab(page, "Color")).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await expect(page.locator(":focus")).toHaveAttribute("role", "slider");
});

test("photos, versions, steps and panels are found by name", async ({
  page,
}) => {
  await search(page, "0455");
  await expect(photo(page, names[1])).toBeVisible();
  await press(page, "Exposure", "ArrowRight", 4);
  await expect(versions(page)).toHaveCount(2);
  await search(page, "original");
  await expect(versions(page).last()).toHaveAttribute("aria-current", "true");

  await search(page, "add radial");
  await expect(slider(page, "Center X")).toBeVisible();
  await search(page, "hide versions");
  await expect(versions(page)).toHaveCount(0);
  await search(page, "versions right");
  const { width } = page.viewportSize()!;
  // It has no place for a moment, while it goes to the other side.
  await expect
    .poll(async () => (await versions(page).first().boundingBox())?.x ?? 0)
    .toBeGreaterThan(width / 2);
});

const field = (page: Page) =>
  page.getByRole("dialog", { name: "Search" }).getByRole("combobox");

/** Types into the search without choosing anything. */
async function lookFor(page: Page, query: string) {
  await page.keyboard.press("Control+k");
  await field(page).fill(query);
}

/** Whether the line on the page is around this, give or take its own room. */
const expectPointed = (page: Page, thing: Locator, state: string) =>
  expect
    .poll(async () => {
      const line = await page
        .locator(`.spotlight[data-state=${state}]`)
        .boundingBox({ timeout: 1000 })
        .catch(() => null);
      const box = await thing.boundingBox();
      if (!line || !box) return "nothing";
      const isAround =
        line.x <= box.x + 1 &&
        line.y <= box.y + 1 &&
        line.x + line.width >= box.x + box.width - 1 &&
        line.y + line.height >= box.y + box.height - 1;
      const isClose = line.height <= box.height + 60;
      return isAround && isClose ? "around" : "elsewhere";
    })
    .toBe("around");

test("a result is pointed at where it is, before and after it is chosen", async ({
  page,
}) => {
  const line = page.locator(".spotlight");
  await page.keyboard.press("Control+k");
  await expect(page.getByRole("option").first()).toBeVisible();
  await expect(line).toHaveCount(0);
  await page.keyboard.press("Escape");

  // On screen already, or further down in its panel.
  await lookFor(page, "exposure");
  await expectPointed(page, slider(page, "Exposure"), "marked");
  // Behind a tab, and on another page.
  await field(page).fill("grain size");
  await expectPointed(page, groupTab(page, "Effects"), "marked");
  await field(page).fill("export");
  const exporting = page
    .getByRole("banner")
    .getByRole("link", { name: "Export", exact: true, includeHidden: true });
  await expectPointed(page, exporting, "marked");

  // Nothing is left of it when the search closes.
  await page.keyboard.press("Escape");
  await expect(line).toHaveCount(0);
  await expect(groupTab(page, "Color")).toHaveAttribute(
    "aria-selected",
    "true",
  );

  // Followed to where it opens, and gone by itself.
  await search(page, "grain size");
  await expectPointed(page, slider(page, "Grain size"), "chosen");
  await expect(line).toHaveCount(0);

  // A panel is found by its own name, and stays open.
  await search(page, "versions");
  const panel = page.getByRole("region", { name: "Versions", exact: true });
  await expectPointed(page, panel, "chosen");
});

test("asking for an edit is found in the Library, and opens in Edit", async ({
  page,
}) => {
  await enter(page, "Library");
  await search(page, "ask for an edit");
  await expect(
    page.getByRole("tab", { name: "Ask", exact: true }),
  ).toHaveAttribute("aria-selected", "true");
});

test("nothing happens when the search is closed", async ({ page }) => {
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await page.keyboard.type("banana");
  await expect(page.getByRole("option")).toHaveCount(0);
  await page.keyboard.press("Enter");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "Search" })).toHaveCount(0);
  await expect(versions(page)).toHaveCount(1);
});

test("every letter of a long search counts, however fast it is typed", async ({
  page,
}) => {
  const panel = page.getByRole("region", { name: "Vectorscope", exact: true });
  const field = page
    .getByRole("dialog", { name: "Search" })
    .getByRole("combobox");
  for (const side of ["left", "right", "left"]) {
    await page.keyboard.press("Control+k");
    await expect(field).toBeFocused();
    // Enter comes before anything was found, and takes what is found then.
    await page.keyboard.type(`Move Vectorscope to the ${side}`);
    await page.keyboard.press("Enter");
    await expect(field).toHaveCount(0);
    const isLeft = async () => (await panel.boundingBox())?.x === 0;
    await expect.poll(isLeft).toBe(side === "left");
  }
});

test("a tool of the Library is pointed at as the panel that it is", async ({
  page,
}) => {
  await enter(page, "Library");
  await lookFor(page, "camera");
  const folded = page.locator("[data-folded-panel=camera]");
  await expectPointed(page, folded, "marked");
  await page.keyboard.press("Enter");
  await expectPointed(
    page,
    page.getByRole("region", { name: "Camera", exact: true }),
    "chosen",
  );
});
