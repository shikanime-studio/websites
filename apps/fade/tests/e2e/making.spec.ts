import type { Locator, Page } from "@playwright/test";
import type { Answer } from "../testings/browser-model";
import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import * as fc from "fast-check";
import { giveModel, takeModel } from "../testings/browser-model";
import { fixture, openFolder, openPlugins } from "../testings/folder";

/** Changing an effect by asking for it, with a model that the test plays. */

const camera = fixture("_DSC0385.JPG");
const words = fc.stringMatching(/^[A-Z][a-z]{3,9}( [a-z]{3,9}){1,2}$/);

const scanLines = readFileSync(
  new URL(
    "../../../../packages/effects/listed/scanlines/effect.ts",
    import.meta.url,
  ),
  "utf8",
);

/** The scan lines under another name, with a slider that paints them red. */
const reddened = (label: string, by: string) =>
  scanLines
    .replace("import { PhotoEffect", "import { d, PhotoEffect")
    .replace('label: "Scan lines"', `label: ${JSON.stringify(label)}`)
    .replace(
      "sliders: {",
      `sliders: {
        red: Slider.make({ label: ${JSON.stringify(by)}, default: 0, min: 0, max: 1, step: 0.01 }),`,
    )
    .replace(
      "return read(at).mul(1 - sliders.strength * dark);",
      "return read(at).mul(1 - sliders.strength * dark).add(d.vec3f(sliders.red, 0, 0));",
    );

const says = (
  code: string,
  said: string,
  shown: Record<string, number> = {},
): Answer => ({
  calls: [{ tool: "change_effect", input: { code, said, shown } }],
  say: "",
});

const asking = (page: Page) =>
  page.getByRole("region", { name: "Change it by asking" });
const field = (page: Page) =>
  asking(page).getByRole("textbox", { name: "What should it do differently?" });
const result = (page: Page) =>
  asking(page).getByRole("status", { name: "Result" });
const draft = (page: Page) =>
  asking(page).getByRole("group", { name: "New version" });
const button = (within: Locator, name: string) =>
  within.getByRole("button", { name, exact: true });

async function ask(page: Page, text: string) {
  await field(page).fill(text);
  await field(page).press("Enter");
}

/** The middle of what the page shows, as one text. */
const shown = (page: Page) =>
  page
    .getByRole("article")
    .locator("canvas")
    .evaluateAll((all) =>
      all
        .map((canvas) =>
          canvas instanceof HTMLCanvasElement ? canvas.toDataURL() : "",
        )
        .join(),
    );

async function openScanLines(page: Page) {
  await openFolder(page, [camera]);
  await openPlugins(page);
  await page.getByRole("link", { name: "Scan lines", exact: true }).click();
  await expect(
    page.getByRole("slider", { name: "Distance", exact: true }),
  ).toBeVisible({ timeout: 40000 });
  await expect(
    page.getByRole("article").locator("[aria-busy=false]"),
  ).toBeVisible();
}

for (const [device, viewport] of [
  ["computer", { width: 1280, height: 800 }],
  ["phone", { width: 390, height: 700 }],
] as const) {
  test.describe(`on a ${device}`, () => {
    test.use({ viewport, hasTouch: device === "phone" });

    test("an effect is changed, taken back, and kept as one's own", async ({
      page,
    }) => {
      const [label, slider, said, wanted] = await generated(
        "Change",
        fc.tuple(words, words, words, words),
      );
      const right = reddened(label, slider);
      await giveModel(page, {
        state: "available",
        answers: [
          // Its mistakes are its own to mend: nobody sees them.
          says(right.replace("d.vec3f(sliders.red", "d.vec3f(sliders.rad"), ""),
          says(reddened("Scan lines", slider), ""),
          says(right, said, { red: 1 }),
          says(right, said, { red: 1 }),
        ],
      });
      await openScanLines(page);
      const before = await shown(page);

      await ask(page, wanted);
      await expect(draft(page)).toContainText(said, { timeout: 40000 });
      await expect(draft(page)).toContainText(wanted);
      await expect(draft(page)).toContainText(label);
      await expect(page.getByRole("slider", { name: slider })).toHaveAttribute(
        "aria-valuenow",
        "1",
      );
      await expect.poll(() => shown(page)).not.toBe(before);

      await button(draft(page), "Undo").click();
      await expect(draft(page)).toHaveCount(0);
      await expect(page.getByRole("slider", { name: slider })).toHaveCount(0);

      await ask(page, wanted);
      await expect(draft(page)).toBeVisible({ timeout: 40000 });
      await button(draft(page), "Keep").click();
      const own = page.getByRole("article", { name: label, exact: true });
      await expect(own).toContainText(
        "Made from Scan lines, by Shikanime Studio",
      );
      await page.reload();
      await expect(own.getByRole("switch", { name: label })).toBeChecked();
      await expect(own.getByRole("slider", { name: slider })).toHaveAttribute(
        "aria-valuenow",
        "1",
      );
      // The one that it was made from is still there to add.
      await page.getByRole("link", { name: "Modules" }).last().click();
      await expect(
        page.getByRole("switch", { name: "Scan lines", exact: true }),
      ).not.toBeChecked();
    });
  });
}

test("one's own effect is changed in place", async ({ page }) => {
  const [first, second, said] = await generated(
    "Twice",
    fc.tuple(words, words, words),
  );
  await giveModel(page, {
    state: "available",
    answers: [
      says(reddened(first, "Red"), said),
      says(reddened(second, "Red"), said),
    ],
  });
  await openScanLines(page);
  await ask(page, said);
  await button(draft(page), "Keep").click({ timeout: 40000 });
  await expect(page.getByRole("article", { name: first })).toBeVisible();
  const address = page.url();
  await ask(page, said);
  await button(draft(page), "Keep").click({ timeout: 40000 });
  await expect(page.getByRole("article", { name: second })).toBeVisible();
  expect(page.url()).toBe(address);
});

test("Stop ends it, and nothing is changed", async ({ page }) => {
  await giveModel(page, { state: "available", answers: [] });
  await openScanLines(page);
  await ask(page, await generated("Words", words));
  await button(asking(page), "Stop").click();
  await expect(result(page)).toHaveText("Stopped.");
  await expect(draft(page)).toHaveCount(0);
  await expect(field(page)).toBeEnabled();
});

test("a model that can't do it says why", async ({ page }) => {
  const why = await generated("Why", words);
  await giveModel(page, {
    state: "available",
    answers: [{ calls: [], say: why }],
  });
  await openScanLines(page);
  await ask(page, await generated("Words", words));
  await expect(result(page)).toHaveText(`Nothing was changed. ${why}`);
});

test("without a model, the field is there and says why it is off", async ({
  page,
}) => {
  await takeModel(page);
  await openScanLines(page);
  await expect(field(page)).toBeDisabled();
  await expect(asking(page)).toContainText("This browser has no assistant");
});
