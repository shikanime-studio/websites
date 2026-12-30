import type { Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { troubleWith, warningSign } from "@shikanime-studio/config/attention";
import { plugins } from "../../src/lib/plugins/plugins";
import { modulesOf } from "../../src/lib/workspace/workspaces";
import {
  choose,
  enter,
  fixture,
  leavePlugins,
  list,
  openFolder,
  openPlugins,
  photo,
  picture,
  press,
  select,
  settled,
  slider,
  versions,
  wav,
} from "./folder";

/** Switching off what Fade is made of, and what that does to a photo. */

const camera = fixture("_DSC0385.JPG");
const { name } = camera;

const plugin = (page: Page, label: string) =>
  page.getByRole("switch", { name: label, exact: true });

async function turn(page: Page, label: string, isOn: boolean) {
  await openPlugins(page);
  await plugin(page, label).click();
  await expect(plugin(page, label)).toBeChecked({ checked: isOn });
  await leavePlugins(page);
  await expect(photo(page, name)).toBeVisible();
}

/** The exported photo is as wide as this. */
const exportedSize = (page: Page) =>
  page.getByRole("group", { name: "Export tools" }).getByText("pixels").last();

test("an effect that is off is not drawn, and is back with its settings", async ({
  page,
}) => {
  await openFolder(page, [camera]);
  const original = await settled(page, name);
  await enter(page, "Color");
  await press(page, "Exposure", "ArrowRight", 20);
  await expect.poll(() => picture(page, name)).not.toBe(original);
  const bright = await settled(page, name);
  await expect(versions(page)).toHaveCount(2);

  await turn(page, "Light", false);
  await expect.poll(() => picture(page, name)).toBe(original);
  await expect(slider(page, "Exposure")).toHaveCount(0);
  await expect(slider(page, "Temperature")).toBeVisible();
  await expect(versions(page)).toHaveCount(2);
  // The search does not lead to what is not there.
  await page.keyboard.press("Control+k");
  await page.keyboard.type("exposure");
  // Only the step and its version are found, by their names.
  await expect(page.getByRole("option")).toHaveText([
    "Exposure",
    /Shown now/,
    "Remove Exposure",
  ]);
  await page.keyboard.press("Escape");

  // It is remembered, and the photo says what it is without.
  await page.reload();
  await expect(photo(page, name)).toBeVisible();
  await expect.poll(() => picture(page, name)).toBe(original);
  const told = await troubleWith(page, "This photo uses Light");
  await told.getByRole("button", { name: "Switch on" }).click();
  await expect.poll(() => picture(page, name)).toBe(bright);
  await expect(warningSign(page)).toHaveCount(0);
  await expect(slider(page, "Exposure")).toHaveAttribute("aria-valuenow", "1");
});

test("sounds are not played with their viewer off, and are with it on", async ({
  page,
}) => {
  await openFolder(page, [camera, { name: "sound.wav", bytes: wav() }]);
  await turn(page, "Sounds", false);
  await select(page, "sound.wav");
  await expect(
    page.getByText("Sounds: switched off in Settings."),
  ).toBeVisible();
  await expect(page.locator("audio")).toHaveCount(0);

  await page.reload();
  await page.getByRole("button", { name: "Switch on" }).click();
  await expect(page.locator("audio[aria-label='sound.wav']")).toBeVisible();
  await openPlugins(page);
  await expect(plugin(page, "Sounds")).toBeChecked();
  // Photos can't be switched off.
  await expect(plugin(page, "Photos")).toHaveCount(0);
});

test("without the crop, a photo is shown and exported whole", async ({
  page,
}) => {
  await openFolder(page, [camera]);
  await enter(page, "Frame");
  await page.getByRole("button", { name: "Turn right", exact: true }).click();
  await enter(page, "Export");
  await expect(exportedSize(page)).toHaveText("876 × 584 pixels");
  await page.keyboard.press("Escape");

  await turn(page, "Crop", false);
  await enter(page, "Frame");
  await expect(page.getByRole("button", { name: "Crop photo" })).toHaveCount(0);
  await enter(page, "Export");
  await expect(exportedSize(page)).toHaveText("584 × 876 pixels");
  await troubleWith(page, "This photo uses Crop");
  await page.keyboard.press("Escape");

  await page.evaluate(() => {
    Reflect.deleteProperty(window, "showSaveFilePicker");
    Reflect.deleteProperty(Window.prototype, "showSaveFilePicker");
  });
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page
      .getByRole("group", { name: "Export tools" })
      .getByRole("button", { name: "Export photo" })
      .click(),
  ]);
  const base64 = await readFile(await download.path(), "base64");
  const size = await page.evaluate(async (data) => {
    const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
    const { width, height } = await createImageBitmap(new Blob([bytes]));
    return [width, height];
  }, base64);
  expect(size).toEqual([584, 876]);
});

test("photos are not exported as what is off, until it is on again", async ({
  page,
}) => {
  await openFolder(page, [camera]);
  const format = list(page, "Format");
  await enter(page, "Export");
  await choose(page, "Format", "PNG");
  await expect(format).toHaveText(/^PNG/);
  await page.keyboard.press("Escape");

  await turn(page, "PNG", false);
  await enter(page, "Export");
  await expect(format).toHaveText(/^JPEG/);
  await format.click();
  await expect(page.getByRole("option", { name: /^WebP/ })).toBeVisible();
  await expect(page.getByRole("option", { name: /^PNG/ })).toHaveCount(0);
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");

  await turn(page, "PNG", true);
  await enter(page, "Export");
  await expect(format).toHaveText(/^PNG/);
});

test.describe("on a phone", () => {
  test.use({
    viewport: { width: 390, height: 700 },
    hasTouch: true,
    isMobile: true,
  });

  test("a workspace shows what is left of its tools", async ({ page }) => {
    await openFolder(page, [camera]);
    await openPlugins(page);
    for (const { label } of modulesOf("effects", plugins)) {
      await plugin(page, label).tap();
    }
    await plugin(page, "Crop").tap();
    const width = await page.evaluate(
      () => document.documentElement.scrollWidth,
    );
    expect(width).toBe(390);
    await leavePlugins(page);

    const tab = (label: string) =>
      page
        .getByRole("navigation", { name: "Workspaces" })
        .getByRole("button", { name: label });
    const tool = (label: string) =>
      page.getByRole("tab", { name: label, exact: true });
    await tab("Frame").tap();
    await expect(tool("Lens")).toHaveAttribute("aria-selected", "true");
    await expect(tool("Crop")).toHaveCount(0);
    await expect(page.getByRole("img", { name: "Crop frame" })).toHaveCount(0);
    await tab("Effects").tap();
    await expect(page.getByRole("region", { name: "Effects" })).toBeVisible();
    await expect(tool("Grain")).toHaveCount(0);
    await tab("Color").tap();
    await expect(slider(page, "Exposure")).toBeVisible();
  });
});
