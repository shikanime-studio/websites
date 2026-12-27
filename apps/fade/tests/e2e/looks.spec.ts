import type { Page } from "@playwright/test";
import type { Color } from "./folder";
import { expect, test } from "@playwright/test";
import { colorChart, grayRamp } from "./chart";
import {
  colorsAt,
  openFolder,
  picture,
  press,
  settled,
  slider,
} from "./folder";

/** Presets, the levels, and the sections that tools are in. */

const button = (page: Page, label: string) =>
  page.getByRole("button", { name: label, exact: true });

const steps = [0.1, 0.26, 0.42, 0.58, 0.74, 0.9];
const grid = steps.flatMap((y) => steps.map((x) => [x, y] as const));

const mean = (list: readonly number[]) =>
  list.reduce((sum, value) => sum + value, 0) / list.length;
const chroma = (list: readonly Color[]) =>
  mean(list.map((color) => Math.max(...color) - Math.min(...color)));
const warmth = (list: readonly Color[]) => mean(list.map(([r, , b]) => r - b));

test("each preset has a look of its own, in place of the last", async ({
  page,
}) => {
  test.setTimeout(90_000);
  const { name } = colorChart;
  await openFolder(page, [colorChart]);
  const plain = await picture(page, name);
  const before = await colorsAt(page, name, grid);
  const looks: Readonly<Record<string, (now: readonly Color[]) => boolean>> = {
    Punchy: (now) => chroma(now) > chroma(before) + 5,
    "Faded film": (now) => chroma(now) < chroma(before) - 5,
    "Black and white": (now) => chroma(now) < 1,
    "Golden hour": (now) => warmth(now) > warmth(before) + 10,
  };
  const presets = page.getByRole("list", { name: "Presets" });
  await expect(presets.getByRole("button")).toHaveText(Object.keys(looks));

  const seen = new Map<string, string>();
  const apply = async (label: string) => {
    const last = await picture(page, name);
    await presets.getByRole("button", { name: label, exact: true }).click();
    await expect.poll(() => picture(page, name)).not.toBe(last);
    await expect
      .poll(async () => looks[label]!(await colorsAt(page, name, grid)))
      .toBe(true);
    return settled(page, name);
  };
  for (const label of Object.keys(looks)) seen.set(label, await apply(label));
  expect(new Set([plain, ...seen.values()]).size).toBe(5);
  // Nothing of the one before is left.
  expect(await apply("Punchy")).toBe(seen.get("Punchy"));
});

test("the levels are those of the photo as edited", async ({ page }) => {
  test.setTimeout(90_000);
  await openFolder(page, [grayRamp]);
  /** Where the middle of the levels of red is, from 0 to 255. */
  const middle = () =>
    page
      .locator("path[fill='#ff0000']")
      .first()
      .evaluate((path) => {
        const points = Array.from(
          path.getAttribute("d")!.matchAll(/L([\d.]+),([\d.]+)/g),
          ([, x, y]) => [Number(x), 100 - Number(y)] as const,
        );
        const all = points.reduce((sum, [, count]) => sum + count, 0);
        return points.reduce((sum, [x, count]) => sum + x * count, 0) / all;
      });
  await expect
    .poll(async () => Math.abs((await middle()) - 127.5))
    .toBeLessThan(5);
  await press(page, "Exposure", "ArrowRight", 20);
  await expect.poll(middle).toBeGreaterThan(140);
  await press(page, "Exposure", "ArrowLeft", 40);
  await expect.poll(middle).toBeLessThan(115);
});

test("a section that is closed stays closed", async ({ page }) => {
  test.setTimeout(90_000);
  await openFolder(page, [colorChart]);
  const section = button(page, "Light");
  await expect(slider(page, "Exposure")).toBeVisible();
  await section.click();
  await expect(slider(page, "Exposure")).toBeHidden();
  await button(page, "Presets").click();
  await expect(button(page, "Punchy")).toBeHidden();

  await openFolder(page, [colorChart]);
  await expect(slider(page, "Temperature")).toBeVisible();
  await expect(slider(page, "Exposure")).toBeHidden();
  await expect(button(page, "Punchy")).toBeHidden();
  await section.click();
  await expect(slider(page, "Exposure")).toBeVisible();
});
