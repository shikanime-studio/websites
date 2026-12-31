import type { Locator, Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import * as fc from "fast-check";
import {
  addStep,
  expectPlace,
  fixture,
  openFolder,
  photo,
  press,
  slider,
  toProjects,
  versions,
} from "./folder";

/** Texts that a double click changes, and what a right click offers. */

const camera = fixture("_DSC0385.JPG");
const other = fixture("_DSC0455.JPG");
const words = fc.stringMatching(/^[A-Z][a-z]{3,9}$/);
const twoWords = fc.uniqueArray(words, { minLength: 2, maxLength: 2 });

const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
const card = (page: Page, name: string) =>
  page.getByRole("article", { name, exact: true });
const item = (page: Page, name: string | RegExp) =>
  page.getByRole("menuitem", {
    name,
    ...(typeof name === "string" && { exact: true }),
  });
const field = (page: Page, name: string) =>
  page.getByRole("textbox", { name, exact: true });
const inPhotos = (page: Page, name: string) =>
  page.getByRole("group", { name: "All photos" }).getByRole("button", {
    name: `Select ${name}`,
  });
const graph = (page: Page) => page.getByRole("list", { name: "Graph" });
const step = (page: Page, name: string) =>
  graph(page).getByRole("button", { name, exact: true });

/** The menu of what is there, by a right click on it. */
async function ask(page: Page, thing: Locator) {
  await thing.click({ button: "right" });
  await expect(page.getByRole("menu")).toBeVisible();
}

test("a project gets another name where it stands", async ({ page }) => {
  const [first, second] = await generated("names of a project", twoWords);
  await openFolder(page, [camera]);
  await toProjects(page);

  await card(page, "shoot").getByRole("heading").getByText("shoot").dblclick();
  await expect(field(page, "Name")).toBeFocused();
  await field(page, "Name").fill(first!);
  await page.keyboard.press("Enter");
  await expect(card(page, first!)).toBeVisible();

  await ask(page, card(page, first!).getByRole("heading"));
  await item(page, "Rename").click();
  await expect(field(page, "Name")).toBeFocused();
  await field(page, "Name").fill(second!);
  await page.keyboard.press("Escape");
  await expect(card(page, first!)).toBeVisible();

  // Without a name it would not be found again.
  await card(page, first!).getByRole("heading").getByText(first!).dblclick();
  await field(page, "Name").fill(" ");
  await page.keyboard.press("Enter");
  await page.reload();
  await expect(card(page, first!)).toBeVisible();

  await ask(page, button(page, `Open ${first}`));
  await item(page, "Delete").click();
  await expect(page.getByRole("alertdialog")).toBeVisible();
  await page.getByRole("button", { name: "Cancel" }).click();
  await ask(page, button(page, `Open ${first}`));
  await item(page, "Open").click();
  await expectPlace(page, "library");
  await expect(button(page, `Select ${camera.name}`)).toBeVisible();
});

test("a slider takes a number, and no more than it goes", async ({ page }) => {
  const hundredths = await generated(
    "a brightness",
    fc.integer({ min: 1, max: 99 }),
  );
  await openFolder(page, [camera]);
  await press(page, "Exposure", "ArrowRight");
  const exposure = slider(page, "Exposure");
  const type = async (typed: string) => {
    const shown = await exposure.getAttribute("aria-valuenow");
    await page
      .getByRole("group", { name: /tools$/ })
      .last()
      .getByText(Number(shown).toFixed(2), { exact: true })
      .first()
      .dblclick();
    await field(page, "Type a value for Exposure").fill(typed);
    await page.keyboard.press("Enter");
  };
  const value = hundredths / 100;
  await type(`-${String(value).replace(".", ",")}`);
  await expect(exposure).toHaveAttribute("aria-valuenow", String(-value));
  await type("not a number");
  await expect(exposure).toHaveAttribute("aria-valuenow", String(-value));
  await type("1000");
  await expect(exposure).toHaveAttribute(
    "aria-valuenow",
    (await exposure.getAttribute("aria-valuemax"))!,
  );
});

test("a right click on a step is for that step", async ({ page }) => {
  const wanted = await generated("name of a step", words);
  await openFolder(page, [camera]);
  await addStep(page, "Whole photo");
  await addStep(page, "Radial gradient");
  await expect(step(page, "Radial 1")).toHaveAttribute("aria-pressed", "true");

  await ask(page, step(page, "Whole photo 1"));
  await expect(step(page, "Whole photo 1")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await item(page, "Rename").click();
  await expect(field(page, "Step name")).toBeFocused();
  await field(page, "Step name").fill(wanted);
  await page.keyboard.press("Enter");
  await expect(step(page, wanted)).toBeVisible();

  await ask(page, step(page, "Radial 1"));
  await item(page, "Remove Radial 1").click();
  await expect(step(page, "Radial 1")).toHaveCount(0);

  // The photo itself is no step, and the first step stays.
  await graph(page).getByRole("button").first().click({ button: "right" });
  await expect(item(page, "Rename")).toHaveCount(0);
  await ask(page, step(page, "Global"));
  await expect(item(page, /^Remove/)).toHaveAttribute("aria-disabled", "true");
});

test("a right click on a photo goes there, and marks it", async ({ page }) => {
  await openFolder(page, [camera, other]);
  await expect(photo(page, camera.name)).toBeVisible();
  await press(page, "Exposure", "ArrowRight", 5);
  const moved = await slider(page, "Exposure").getAttribute("aria-valuenow");
  await ask(page, inPhotos(page, camera.name));
  await item(page, "Copy edits").click();

  await ask(page, inPhotos(page, other.name));
  await expect(photo(page, other.name)).toBeVisible();
  await item(page, "Paste edits").click();
  await expect(slider(page, "Exposure")).toHaveAttribute(
    "aria-valuenow",
    moved!,
  );
  await ask(page, inPhotos(page, other.name));
  await item(page, "Pick").click();
  await ask(page, inPhotos(page, other.name));
  await expect(item(page, "No longer pick")).toBeVisible();
  await item(page, "Stars").hover();
  await item(page, "3 stars").click();
  await expect(inPhotos(page, other.name)).toHaveAccessibleDescription(
    /3 stars/,
  );
});

test("a note on a version opens again with a double click", async ({
  page,
}) => {
  const [first, second] = await generated("notes", twoWords);
  await openFolder(page, [camera]);
  // One press, as more of them can become two versions on a slow machine.
  await press(page, "Exposure", "ArrowRight");
  await expect(versions(page)).toHaveCount(2);
  const row = versions(page).first();

  await ask(page, row);
  await item(page, /^Note on/).click();
  await page.getByRole("textbox", { name: /^Note on/ }).fill(first!);
  await row.getByRole("button", { name: /^Close the note/ }).click();
  await row.getByText(first!).dblclick();
  await page.getByRole("textbox", { name: /^Note on/ }).fill(second!);
  await row.getByRole("button", { name: /^Close the note/ }).click();
  await expect(row).toContainText(second!);

  await ask(page, versions(page).last());
  await item(page, "Show").click();
  await expect(versions(page).last()).toHaveAttribute("aria-current", "true");
});

test("a preset of one's own gets another name", async ({ page }) => {
  const [first, second] = await generated("names of a preset", twoWords);
  await openFolder(page, [camera]);
  await press(page, "Exposure", "ArrowRight", 4);
  await page.getByRole("tab", { name: "Presets", exact: true }).click();
  await button(page, "Save this").first().click();
  const dialog = page.getByRole("dialog", { name: "Save as preset" });
  await dialog.getByRole("textbox", { name: "Name" }).fill(first!);
  await dialog.getByRole("button", { name: "Save preset" }).click();
  await expect(dialog).toHaveCount(0);
  await button(page, "All").click();

  await page.getByText(first!, { exact: true }).last().dblclick();
  await field(page, "Name").fill(second!);
  await page.keyboard.press("Enter");
  await expect(button(page, second!).first()).toBeVisible();
  await expect(button(page, first!)).toHaveCount(0);

  // One of Fade's own keeps its name.
  await ask(page, button(page, "Punchy").last());
  await expect(item(page, "Rename")).toHaveAttribute("aria-disabled", "true");
  await item(page, "Use on the photo").click();
  await expect(button(page, "Punchy").last()).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});

test.describe("with a finger", () => {
  test.use({
    viewport: { width: 390, height: 700 },
    hasTouch: true,
    isMobile: true,
  });

  test("a finger that stays on a project opens its menu", async ({ page }) => {
    const wanted = await generated("name of a project", words);
    await openFolder(page, [camera]);
    await toProjects(page);
    const { x, y } = (await button(page, "Open shoot").boundingBox())!;
    const client = await page.context().newCDPSession(page);
    const touch = (type: "touchStart" | "touchEnd", touchPoints: object[]) =>
      client.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: touchPoints as { x: number; y: number }[],
      });
    await touch("touchStart", [{ x: x + 40, y: y + 40 }]);
    await expect(page.getByRole("menu")).toBeVisible();
    await touch("touchEnd", []);
    await item(page, "Rename").tap();
    await expect(field(page, "Name")).toBeFocused();
    // Smaller, and the phone zooms in.
    await expect(field(page, "Name")).toHaveCSS("font-size", "16px");
    await field(page, "Name").fill(wanted);
    await page.keyboard.press("Enter");
    await expect(card(page, wanted)).toBeVisible();
  });
});
