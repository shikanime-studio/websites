import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import * as fc from "fast-check";
import {
  addStep,
  fixture,
  leaveSettings,
  openFolder,
  openSettings,
  photo,
} from "../testings/folder";

/** Changing what the keys do, in the settings. */

const names = ["_DSC0385.JPG", "_DSC0455.JPG"] as const;

/** Letters that do nothing before. */
const free = [..."bcdefgijklmnqrstwy"];

/** The keys of a shortcut, which a press changes. */
const keysOf = (page: Page, name: string) =>
  page.getByRole("button", { name: new RegExp(`^${name}: `) });

const isOpen = (page: Page, name: string) =>
  expect(page.getByRole("button", { name: `Select ${name}` })).toHaveAttribute(
    "aria-current",
    "true",
  );

test.beforeEach(async ({ page }) => {
  await openFolder(page, names.map(fixture));
});

test("keys are changed by pressing them, and stay so", async ({ page }) => {
  const key = await generated("the new key", fc.constantFrom(...free));
  await openSettings(page, "shortcuts");
  await keysOf(page, "Next file").click();
  await expect(page.getByRole("button", { name: "Press keys…" })).toBeVisible();
  await page.keyboard.press(key);
  await expect(keysOf(page, "Next file")).toHaveText(key.toUpperCase());

  await leaveSettings(page);
  await isOpen(page, names[0]);
  await page.keyboard.press("ArrowRight");
  await isOpen(page, names[0]);
  const before = page.url();
  await page.keyboard.press(key);
  await isOpen(page, names[1]);

  // A moment later the address has it too, which a refresh goes by.
  await expect(page).not.toHaveURL(before);
  await page.reload();
  await isOpen(page, names[1]);
  await page.keyboard.press("ArrowLeft");
  await isOpen(page, names[0]);
  await page.keyboard.press(key);
  await isOpen(page, names[1]);

  // Fade's own come back.
  await openSettings(page, "shortcuts");
  await page.getByRole("button", { name: "Reset “Next file”" }).click();
  await expect(keysOf(page, "Next file")).toHaveText("→");
});

test("keys that are taken are only moved when that is chosen", async ({
  page,
}) => {
  await openSettings(page, "shortcuts");
  const search = keysOf(page, "Search");
  const next = keysOf(page, "Next file");
  const before = (await search.textContent())!;
  const askForSearch = async () => {
    await next.click();
    await page.keyboard.press("ControlOrMeta+k");
    await expect(page.getByText("is already used for “Search”")).toBeVisible();
  };
  await askForSearch();
  await page.getByRole("button", { name: "Keep as it was" }).click();
  await expect(search).toHaveText(before);
  await expect(next).toHaveText("→");

  await askForSearch();
  await page.getByRole("button", { name: "Use it here instead" }).click();
  await expect(search).toHaveText("None");
  await expect(next).toHaveText(before);

  await leaveSettings(page);
  await page.keyboard.press("ControlOrMeta+k");
  await isOpen(page, names[1]);
  await expect(page.getByRole("dialog")).toHaveCount(0);

  await openSettings(page, "shortcuts");
  await page.getByRole("button", { name: "Reset all shortcuts" }).click();
  await expect(search).toHaveText(before);
  await expect(next).toHaveText("→");
});

test("Escape keeps the keys, and Backspace takes them away", async ({
  page,
}) => {
  await openSettings(page, "shortcuts");
  const next = keysOf(page, "Next file");
  await next.click();
  await page.keyboard.press("Escape");
  await expect(next).toHaveText("→");
  await next.click();
  await page.keyboard.press("Backspace");
  await expect(next).toHaveText("None");
  await leaveSettings(page);
  await page.keyboard.press("ArrowRight");
  await isOpen(page, names[0]);
});

test("a photo is rated with the keys that were chosen", async ({ page }) => {
  const [stars, mark, mask] = await generated(
    "the new keys",
    fc.shuffledSubarray(free, { minLength: 3, maxLength: 3 }),
  );
  await openSettings(page, "shortcuts");
  for (const [name, key] of [
    ["Give 4 stars", stars!],
    ["Reject", mark!],
    ["Show mask", mask!],
  ] as const) {
    await keysOf(page, name).click();
    await page.keyboard.press(key);
    await expect(keysOf(page, name)).toHaveText(key.toUpperCase());
  }
  await leaveSettings(page);
  const first = page.getByRole("button", { name: `Select ${names[0]}` });
  const isRated = (as: string | RegExp) =>
    expect(first).toHaveAccessibleDescription(as);
  await page.keyboard.press("4");
  await page.keyboard.press("x");
  await isRated("");
  await page.keyboard.press(stars!);
  await isRated("4 stars");
  await page.keyboard.press(mark!);
  await isRated(/Rejected.*4 stars/);

  await addStep(page, "Radial gradient");
  // The key is the photo's, so it waits for that.
  await expect(photo(page, names[0])).toBeVisible();
  const shown = page.getByRole("button", { name: "Show mask" });
  await expect(shown).toHaveAttribute("aria-pressed", "false");
  await page.keyboard.press("o");
  await expect(shown).toHaveAttribute("aria-pressed", "false");
  await page.keyboard.press(mask!);
  await expect(shown).toHaveAttribute("aria-pressed", "true");
});

test("the header says which keys search has now", async ({ page }) => {
  const key = await generated("the new key", fc.constantFrom(...free));
  await openSettings(page, "shortcuts");
  await keysOf(page, "Search").click();
  await page.keyboard.press(`Alt+${key}`);
  await expect(keysOf(page, "Search")).toContainText(key.toUpperCase());
  await leaveSettings(page);
  await page.getByRole("button", { name: "Search", exact: true }).hover();
  await expect(page.getByRole("tooltip")).toContainText(key.toUpperCase());
  await page.keyboard.press(`Alt+${key}`);
  await expect(page.getByRole("dialog", { name: "Search" })).toBeVisible();
});

test("the bar over the photo says which keys its tools have now", async ({
  page,
}) => {
  const key = await generated("the new key", fc.constantFrom(...free));
  const hand = page.getByRole("button", { name: "Move the photo" });
  const isSaid = async (keys: string) => {
    await hand.hover();
    await expect(page.getByRole("tooltip")).toHaveText(
      `Move the photo (${keys})`,
    );
  };
  await isSaid("H");
  await openSettings(page, "shortcuts");
  await keysOf(page, "Move the photo with the hand").click();
  await page.keyboard.press(key);
  await leaveSettings(page);
  await isSaid(key.toUpperCase());
  await page.keyboard.press(key);
  await expect(hand).toHaveAttribute("aria-pressed", "true");
});

test.describe("on a phone", () => {
  test.use({
    viewport: { width: 320, height: 640 },
    hasTouch: true,
    isMobile: true,
  });

  test("every shortcut fits, also while it changes", async ({ page }) => {
    await openSettings(page, "shortcuts");
    await keysOf(page, "Whole photo or full size").tap();
    await page.keyboard.press("ControlOrMeta+Shift+v");
    await expect(
      page.getByRole("button", { name: "Use it here instead" }),
    ).toBeVisible();
    const width = await page.evaluate(
      () => document.documentElement.scrollWidth,
    );
    expect(width).toBe(320);
  });
});
