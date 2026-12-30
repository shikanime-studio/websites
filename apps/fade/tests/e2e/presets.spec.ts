import type { Page } from "@playwright/test";
import type { Color } from "./folder";
import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import { expectFitForPhone } from "@shikanime-studio/config/phone-page";
import * as fc from "fast-check";
import { colorChart, turnedChart } from "./chart";
import {
  colorsAt,
  openFolder,
  photo,
  picture,
  press,
  settled,
  slider,
} from "./folder";

/** The presets under the photo, in a window with panels and on a phone. */

const { name } = colorChart;
const button = (page: Page, label: string) =>
  page.getByRole("button", { name: label, exact: true });
const strip = (page: Page) =>
  page.getByRole("list", { name: "Presets", exact: true });
const preset = (page: Page, label: string) =>
  strip(page).getByRole("button", { name: label, exact: true });
const openPresets = (page: Page) =>
  page.getByRole("tab", { name: "Presets", exact: true }).click();

const Builtin = ["Punchy", "Faded film", "Black and white", "Golden hour"];

const steps = [0.1, 0.26, 0.42, 0.58, 0.74, 0.9];
const grid = steps.flatMap((y) => steps.map((x) => [x, y] as const));
const mean = (list: readonly number[]) =>
  list.reduce((sum, value) => sum + value, 0) / list.length;
const chroma = (list: readonly Color[]) =>
  mean(list.map((color) => Math.max(...color) - Math.min(...color)));
const warmth = (list: readonly Color[]) => mean(list.map(([r, , b]) => r - b));

test("each preset does something else, in place of the last", async ({
  page,
}) => {
  await openFolder(page, [colorChart]);
  await openPresets(page);
  const plain = await picture(page, name);
  const before = await colorsAt(page, name, grid);
  const does: Readonly<Record<string, (now: readonly Color[]) => boolean>> = {
    Punchy: (now) => chroma(now) > chroma(before) + 5,
    "Faded film": (now) => chroma(now) < chroma(before) - 5,
    "Black and white": (now) => chroma(now) < 1,
    "Golden hour": (now) => warmth(now) > warmth(before) + 10,
  };
  const seen = new Map<string, string>();
  const apply = async (label: string) => {
    const last = await picture(page, name);
    await preset(page, label).click();
    await expect(preset(page, label)).toHaveAttribute("aria-pressed", "true");
    await expect(strip(page).locator("[aria-pressed=true]")).toHaveCount(1);
    await expect.poll(() => picture(page, name)).not.toBe(last);
    await expect
      .poll(async () => does[label]!(await colorsAt(page, name, grid)))
      .toBe(true);
    return settled(page, name);
  };
  for (const label of Object.keys(does)) seen.set(label, await apply(label));
  expect(new Set([plain, ...seen.values()]).size).toBe(5);
  // Nothing of the one before is left.
  expect(await apply("Punchy")).toBe(seen.get("Punchy"));

  await preset(page, "Original").click();
  await expect.poll(() => picture(page, name)).toBe(plain);
});

test("a preset is tried by pointing at it, and gone without a click", async ({
  page,
}) => {
  await openFolder(page, [colorChart]);
  await openPresets(page);
  const plain = await settled(page, name);
  await preset(page, "Black and white").hover();
  await expect
    .poll(async () => chroma(await colorsAt(page, name, grid)))
    .toBeLessThan(1);
  await expect(preset(page, "Original")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.getByRole("banner").hover();
  await expect.poll(() => picture(page, name)).toBe(plain);
});

test("the sliders go to a preset that is pointed at, and back", async ({
  page,
}) => {
  await openFolder(page, [colorChart]);
  await openPresets(page);
  await expect(preset(page, "Golden hour").locator("canvas")).toBeVisible();
  const steps = await generated(
    "how far a slider was moved by hand",
    fc.integer({ min: 1, max: 9 }),
  );
  await press(page, "Contrast", "ArrowRight", steps);
  const at = async (label: string) =>
    Number(await slider(page, label).getAttribute("aria-valuenow"));
  const own = await at("Contrast");
  const moved = async (contrast: number, saturation: number) => {
    await expect.poll(() => at("Contrast")).toBeCloseTo(contrast);
    await expect.poll(() => at("Saturation")).toBeCloseTo(saturation);
  };

  await preset(page, "Black and white").hover();
  await moved(own + 0.2, -1);
  // The slider still has the keyboard: a key does not take the preset over.
  await page.keyboard.press("ArrowRight");
  await moved(own, 0);

  // Pressed, the preset stays on the sliders until the mouse leaves it.
  await preset(page, "Punchy").hover();
  await moved(own + 0.15, 0);
  await preset(page, "Punchy").click();
  await moved(own + 0.15, 0);
  await page.getByRole("banner").hover();
  await moved(own, 0);

  // The keyboard shows it too.
  await preset(page, "Punchy").focus();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await expect(preset(page, "Black and white")).toBeFocused();
  await moved(own + 0.2, -1);
  await expect(slider(page, "Strength")).toHaveAttribute("aria-valuenow", "1");
});

test("what was moved by hand outlasts presets of any strength", async ({
  page,
}) => {
  await openFolder(page, [colorChart]);
  await press(page, "Exposure", "ArrowRight", 5);
  const moved = await slider(page, "Exposure").getAttribute("aria-valuenow");
  await openPresets(page);
  // They are drawn after the photo, which then stays as it is.
  await expect(preset(page, "Golden hour").locator("canvas")).toBeVisible();
  const plain = await settled(page, name);
  const { labels, less } = await generated(
    "presets, and how much weaker the last one is",
    fc.record({
      labels: fc.array(fc.constantFrom(...Builtin), {
        minLength: 1,
        maxLength: 4,
      }),
      less: fc.integer({ min: 1, max: 9 }),
    }),
  );
  for (const label of labels) await preset(page, label).click();
  const strength = slider(page, "Strength");
  await strength.focus();
  for (let i = 0; i < less; i++) await strength.press("ArrowLeft");
  await expect(strength).toHaveAttribute(
    "aria-valuenow",
    String((100 - less) / 100),
  );
  // The sliders say what the preset does while the mouse is on it.
  await page.getByRole("banner").hover();
  await expect(slider(page, "Exposure")).toHaveAttribute(
    "aria-valuenow",
    moved!,
  );
  await preset(page, "Original").click();
  await expect(strength).toHaveCount(0);
  await expect.poll(() => picture(page, name)).toBe(plain);
});

/** Writes a preset of the open photo, from its window. */
async function savePreset(page: Page, label: string, group: string) {
  await button(page, "Save this").first().click();
  const dialog = page.getByRole("dialog", { name: "Save as preset" });
  await dialog.getByRole("textbox", { name: "Name" }).fill(label);
  await dialog.getByRole("textbox", { name: "Group" }).fill(group);
  return dialog;
}
const words = fc.stringMatching(/^[A-Z][a-z]{3,9}$/);

test("what was done to a photo is saved, and given to another one", async ({
  page,
}) => {
  await openFolder(page, [colorChart, turnedChart]);
  const { label, group } = await generated(
    "the preset",
    fc.record({ label: words, group: words }),
  );
  await openPresets(page);
  const nothing = await savePreset(page, label, group);
  await expect(nothing.getByText("nothing to save yet")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(nothing).toBeHidden();

  await press(page, "Saturation", "Home");
  await press(page, "Exposure", "ArrowRight", 10);
  const dialog = await savePreset(page, label, group);
  await dialog.getByRole("checkbox", { name: "Light" }).uncheck();
  // The other photo shows what it would do there.
  await expect(
    dialog.getByRole("img", { name: `The photo with ${turnedChart.name}` }),
  ).toBeVisible();
  await button(page, "Save preset").click();
  await expect(dialog).toBeHidden();
  await expect(preset(page, label)).toBeVisible();

  await page.keyboard.press("ArrowRight");
  await expect(photo(page, turnedChart.name)).toBeVisible();
  await preset(page, label).click();
  await expect
    .poll(async () => chroma(await colorsAt(page, turnedChart.name, grid)))
    .toBeLessThan(1);
  // The light was left out.
  await expect(slider(page, "Exposure")).toHaveAttribute("aria-valuenow", "0");

  // It is in its group, among the favorites once it is one, and then deleted.
  await button(page, "All").click();
  const all = page.getByRole("dialog", { name: "Presets", exact: true });
  const cards = all.getByRole("list", { name: "All presets" });
  const card = cards.getByRole("button", { name: label, exact: true });
  await all.getByRole("button", { name: group, exact: true }).click();
  await expect(card).toBeVisible();
  await expect(cards.getByRole("button", { name: "Punchy" })).toHaveCount(0);
  await all.getByRole("button", { name: "All presets", exact: true }).click();
  await all
    .getByRole("button", { name: "Make Golden hour a favorite" })
    .click();
  await all.getByRole("button", { name: "Favorites", exact: true }).click();
  await expect(card).toHaveCount(0);
  await expect(
    cards.getByRole("button", { name: "Golden hour", exact: true }),
  ).toBeVisible();
  await all.getByRole("button", { name: "All presets", exact: true }).click();
  await all.getByRole("button", { name: `Delete preset ${label}` }).click();
  await expect(card).toHaveCount(0);
  await expect
    .poll(async () => chroma(await colorsAt(page, turnedChart.name, grid)))
    .toBeLessThan(1);
});

test.describe("on a phone", () => {
  test.use({
    viewport: { width: 390, height: 700 },
    hasTouch: true,
    isMobile: true,
  });

  test("presets are one tap from the photo, and stay there", async ({
    page,
  }) => {
    await openFolder(page, [colorChart]);
    const plain = await settled(page, name);
    await page.getByRole("tab", { name: "Presets", exact: true }).tap();
    await preset(page, "Black and white").tap();
    await expect
      .poll(async () => chroma(await colorsAt(page, name, grid)))
      .toBeLessThan(1);
    const strength = slider(page, "Strength");
    await strength.press("Home");
    await expect.poll(() => picture(page, name)).toBe(plain);
    await strength.press("End");
    await expectFitForPhone(page);

    await button(page, "All").tap();
    const under = page.getByRole("region", { name: "Under the photo" });
    await expect(
      under.getByRole("button", { name: "Make Punchy a favorite" }),
    ).toBeVisible();
    // The photo is still there to see what they do.
    const shown = (await photo(page, name).boundingBox())!;
    const list = (await under.boundingBox())!;
    expect(shown.y + shown.height).toBeLessThanOrEqual(list.y + 1);
    await expectFitForPhone(page);
    await button(page, "Fewer").tap();
    await expect(preset(page, "Black and white")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await page.reload();
    await expect(preset(page, "Black and white")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });
});
