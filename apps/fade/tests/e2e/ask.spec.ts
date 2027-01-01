import type { Page } from "@playwright/test";
import type { Answer } from "../testings/browser-model";
import { expect, test } from "@playwright/test";
import { trouble } from "@shikanime-studio/config/attention";
import { generated } from "@shikanime-studio/config/generated";
import * as fc from "fast-check";
import { giveModel, takeModel } from "../testings/browser-model";
import {
  fixture,
  openAsk,
  openFolder,
  openPanel,
  picture,
  settled,
  slider,
  versions,
} from "../testings/folder";

/** Asking for an edit in words, with a model that the test plays. */

const camera = fixture("_DSC0385.JPG");
const words = fc.stringMatching(/^[A-Z][a-z]{3,9}( [a-z]{3,9}){1,3}$/);
/** Far enough from 0 to be seen, in the steps of the sliders. */
const amount = fc.integer({ min: 20, max: 80 }).map((cents) => cents / 100);

const bar = (page: Page) => page.getByRole("region", { name: /^Ask/ });
const field = (page: Page) =>
  bar(page).getByRole("textbox", { name: "Ask for an edit" });
const toSettings = (page: Page) =>
  bar(page).getByRole("link", { name: "Set up in the settings" });

const result = (page: Page) =>
  bar(page).getByRole("status", { name: "Result" });

async function ask(page: Page, text: string) {
  await field(page).fill(text);
  await field(page).press("Enter");
}

/** Two rounds of work, and what the model says of them. */
const makeEdit = async () => {
  const [exposure, warmth, said] = await generated(
    "Edit",
    fc.tuple(amount, amount, words),
  );
  const answers: Answer[] = [
    { calls: [{ tool: "adjust_light", input: { exposure } }], say: "" },
    {
      calls: [{ tool: "adjust_color", input: { temperature: warmth } }],
      say: "",
    },
    { calls: [], say: said },
  ];
  return { exposure, warmth, said, answers };
};

for (const [device, viewport] of [
  ["computer", { width: 1280, height: 800 }],
  ["phone", { width: 390, height: 700 }],
] as const) {
  test.describe(`on a ${device}`, () => {
    test.use({ viewport, hasTouch: device === "phone" });

    test("what is asked for is done, shown, and undone in one go", async ({
      page,
    }) => {
      const { exposure, warmth, said, answers } = await makeEdit();
      await giveModel(page, { state: "available", answers });
      await openFolder(page, [camera]);
      const before = await settled(page, camera.name);

      await openAsk(page);
      await ask(page, await generated("Words", words));
      await expect(result(page)).toHaveText(said);
      await expect.poll(() => picture(page, camera.name)).not.toBe(before);

      const steps = bar(page).getByRole("list", { name: "What was changed" });
      await expect(steps.getByRole("listitem")).toHaveText([
        `Light: Exposure ${exposure.toFixed(2)}`,
        `Color: Temperature ${warmth.toFixed(2)}`,
      ]);
      await steps.getByRole("button", { name: "Light" }).click();
      await expect(slider(page, "Exposure")).toBeFocused();
      await expect(slider(page, "Exposure")).toHaveAttribute(
        "aria-valuenow",
        String(exposure),
      );

      await bar(page).getByRole("button", { name: "Undo" }).click();
      await expect(steps).toHaveCount(0);
      await expect.poll(() => picture(page, camera.name)).toBe(before);
    });

    test("without a model, the field is greyed and leads to the settings", async ({
      page,
    }) => {
      await takeModel(page);
      await openFolder(page, [camera]);
      await openAsk(page);
      await expect(field(page)).toBeDisabled();
      await expect(bar(page)).toBeInViewport({ ratio: 1 });
      await expect(
        bar(page).getByRole("link", { name: /^Sign in/ }),
      ).toHaveCount(0);
      await bar(page).getByRole("button", { name: "Not set up" }).click();
      const why = page.getByRole("dialog", { name: "The assistant isn't" });
      await expect(why).toContainText("This browser has no assistant");
      await page.keyboard.press("Escape");
      // Nothing is broken, so the header doesn't warn.
      await expect(trouble(page, "assistant")).toHaveCount(0);

      await toSettings(page).click();
      await expect(
        page.getByRole("link", { name: "Sign in with OpenRouter" }),
      ).toBeVisible();
      await page.goBack();
      const close = device === "phone" ? "Close" : "Hide Ask";
      await bar(page).getByRole("button", { name: close }).click();
      await expect(bar(page)).toHaveCount(0);
    });
  });
}

test("a model that is not here yet is only downloaded when told to", async ({
  page,
}) => {
  await giveModel(page, { state: "downloadable", answers: [] });
  await openFolder(page, [camera]);
  await openAsk(page);
  await expect(field(page)).toBeDisabled();
  await toSettings(page).click();
  await page.getByRole("button", { name: "Download the model" }).click();
  await expect(page.getByRole("progressbar")).toBeVisible();
  await page.goBack();
  await expect(field(page)).toBeEnabled();
});

test("Stop ends it, and what was done until then can be undone", async ({
  page,
}) => {
  const { answers } = await makeEdit();
  await giveModel(page, { state: "available", answers: answers.slice(0, 1) });
  await openFolder(page, [camera]);
  const before = await settled(page, camera.name);
  await openAsk(page);
  await ask(page, await generated("Words", words));
  await expect(bar(page).getByRole("button", { name: "Light" })).toBeVisible();
  await bar(page).getByRole("button", { name: "Stop" }).click();
  await expect(result(page)).toHaveText("Stopped.");
  await bar(page).getByRole("button", { name: "Undo" }).click();
  await expect.poll(() => picture(page, camera.name)).toBe(before);
});

test("an answer goes on while another tab is in front", async ({ page }) => {
  const { said, answers } = await makeEdit();
  await giveModel(page, { state: "available", answers });
  await openFolder(page, [camera]);
  const area = page.getByRole("group", { name: /^Photo/ });
  await openPanel(page, "Versions");
  const box = await area.boundingBox();
  await openAsk(page);
  // It takes the room of the versions, and none of the photo.
  expect(await area.boundingBox()).toEqual(box);
  await ask(page, await generated("Words", words));
  await openPanel(page, "Versions");
  await expect(versions(page)).toHaveCount(3);
  await openPanel(page, "Ask");
  await expect(result(page)).toHaveText(said);
});

test("its edits are versions with its name on them", async ({ page }) => {
  const { answers } = await makeEdit();
  await giveModel(page, { state: "available", answers });
  await openFolder(page, [camera]);
  await openAsk(page);
  await ask(page, await generated("Words", words));
  await expect(result(page)).toBeVisible();
  await openPanel(page, "Versions");
  await expect(versions(page).getByText(/^Assistant/)).toHaveCount(2);
});
