import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import * as fc from "fast-check";
import {
  fixture,
  leavePlugins,
  leaveSettings,
  openFolder,
  openPlugins,
  openSettings,
} from "../testings/folder";

/** Using Fade with the keys of another app. */

const names = ["_DSC0385.JPG", "_DSC0455.JPG"] as const;

const choice = (page: Page) =>
  page.getByRole("combobox", { name: "Keys like in" });

async function chooseKeymap(page: Page, name: string) {
  await choice(page).click();
  await page.getByRole("option", { name, exact: true }).click();
  await expect(choice(page)).toContainText(name);
}

const keysOf = (page: Page, name: string) =>
  page.getByRole("button", { name: new RegExp(`^${name}: `) });

const thumb = (page: Page, name: string) =>
  page.getByRole("button", { name: `Select ${name}` });
const isOpen = (page: Page, name: string) =>
  expect(thumb(page, name)).toHaveAttribute("aria-current", "true");

test.beforeEach(async ({ page }) => {
  await openFolder(page, names.map(fixture));
});

test("the keys of DaVinci Resolve work, also after a reload", async ({
  page,
}) => {
  await openSettings(page, "shortcuts");
  await chooseKeymap(page, "DaVinci Resolve");
  await expect(keysOf(page, "Next file")).toHaveText("↓");
  await leaveSettings(page);
  await page.keyboard.press("ArrowRight");
  await isOpen(page, names[0]);
  await page.keyboard.press("ArrowDown");
  await isOpen(page, names[1]);

  await page.reload();
  await isOpen(page, names[1]);
  await page.keyboard.press("ArrowUp");
  await isOpen(page, names[0]);

  await openSettings(page, "shortcuts");
  await chooseKeymap(page, "Fade");
  await expect(keysOf(page, "Next file")).toHaveText("→");
});

test("a keymap is a module, and only one of them is on", async ({ page }) => {
  const keymap = (name: string) =>
    page.getByRole("switch", { name, exact: true });
  await openPlugins(page);
  await page.getByRole("button", { name: "Keys", exact: true }).click();
  await keymap("Lightroom").click();
  await expect(keymap("Lightroom")).toBeChecked();
  await keymap("Capture One").click();
  await expect(keymap("Capture One")).toBeChecked();
  await expect(keymap("Lightroom")).not.toBeChecked();

  // Its page says what it changes.
  await page.getByRole("link", { name: "Capture One", exact: true }).click();
  await expect(
    page.getByRole("region", { name: "Keys that change" }),
  ).toContainText("Show maskM");
  await leavePlugins(page);
  await isOpen(page, names[0]);
  await page.keyboard.press("-");
  await expect(thumb(page, names[0])).toHaveAccessibleDescription(/Rejected/);
});

test("keys that were changed by hand stay, whatever keymap is on", async ({
  page,
}) => {
  const key = await generated("the new key", fc.constantFrom(..."bcdefgij"));
  await openSettings(page, "shortcuts");
  await keysOf(page, "Next file").click();
  await page.keyboard.press(key);
  await chooseKeymap(page, "DaVinci Resolve");
  await expect(keysOf(page, "Next file")).toHaveText(key.toUpperCase());
  await expect(keysOf(page, "Previous file")).toHaveText("↑");
  await page.getByRole("button", { name: "Reset “Next file”" }).click();
  await expect(keysOf(page, "Next file")).toHaveText("↓");
});

test("Space zooms as in Lightroom, and lends no hand", async ({ page }) => {
  await openSettings(page, "shortcuts");
  await chooseKeymap(page, "Lightroom");
  await expect(keysOf(page, "Move the photo while the key is held")).toHaveText(
    "None",
  );
  await leaveSettings(page);
  // A photo of the list that was pressed doesn't take the key.
  await thumb(page, names[1]).click();
  await isOpen(page, names[1]);
  await page.locator(`canvas[aria-label="${names[1]}"]`).hover();
  await page.keyboard.press("Space");
  const fit = page.getByRole("button", { name: "Fit", exact: true });
  await expect(fit).toBeVisible();
  await page.keyboard.press("Space");
  await expect(fit).toBeHidden();
  await isOpen(page, names[1]);
});

/** What the browser does with text, unless Fade took the keys for edits. */
const countTextKeys = () => {
  const done: string[] = [];
  for (const does of ["copy", "paste"]) {
    window.addEventListener(does, () => done.push(does));
  }
  Object.assign(window, { done });
};

test("the keys that copy edits are for the text while one writes", async ({
  page,
}) => {
  const text = await generated("the text", fc.stringMatching(/^[a-z]{3,8}$/));
  await openSettings(page, "shortcuts");
  await chooseKeymap(page, "Camera Raw");
  await leaveSettings(page);
  await page.evaluate(countTextKeys);
  await page.getByRole("button", { name: "Search", exact: true }).click();
  const field = page
    .getByRole("dialog", { name: "Search" })
    .getByRole("combobox");
  await field.fill(text);
  await field.press("ControlOrMeta+a");
  await field.press("ControlOrMeta+c");
  await field.press("ControlOrMeta+v");
  // A browser without a window has no clipboard to look into.
  await expect
    .poll(() => page.evaluate(() => Reflect.get(window, "done")))
    .toEqual(["copy", "paste"]);
});
