import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import * as fc from "fast-check";
import { takeModel } from "./browser-model";
import { fixture, openFolder, picture, settled } from "./folder";
import { playProviders } from "./provider";

/** Asking for an edit with a key of one's own, where the browser has no model. */

const camera = fixture("_DSC0385.JPG");
const words = fc.stringMatching(/^[A-Z][a-z]{3,9}( [a-z]{3,9}){1,3}$/);
const keys = fc.stringMatching(/^[\w-]{39}$/);
const amount = fc.integer({ min: 20, max: 80 }).map((cents) => cents / 100);

const bar = (page: Page) =>
  page.getByRole("region", { name: "Ask for an edit" });
const open = (page: Page) =>
  page
    .getByRole("banner")
    .getByRole("button", { name: "Ask for an edit" })
    .click();
const alert = (page: Page) => page.getByRole("alert");

async function addKey(page: Page, provider: string, key: string) {
  await page.getByRole("radio", { name: provider }).click();
  await page.getByLabel("Key", { exact: true }).fill(key);
  await page.getByRole("button", { name: "Add the key" }).click();
}

test.beforeEach(({ page }) => takeModel(page));

for (const [device, viewport] of [
  ["computer", { width: 1280, height: 800 }],
  ["phone", { width: 390, height: 700 }],
] as const) {
  test.describe(`on a ${device}`, () => {
    test.use({ viewport, hasTouch: device === "phone" });

    test("a key makes asking work, and only its provider sees it", async ({
      page,
    }) => {
      const [key, exposure, asked, said] = await generated(
        "Ask",
        fc.tuple(keys, amount, words, words),
      );
      const sent = await playProviders(page, {
        key,
        answers: [
          { calls: [{ tool: "adjust_light", input: { exposure } }], say: "" },
          { calls: [], say: said },
        ],
      });
      await openFolder(page, [camera]);
      const before = await settled(page, camera.name);
      await open(page);
      await bar(page)
        .getByRole("link", { name: "Use a key of your own" })
        .click();
      await addKey(page, "Gemini", key);
      await expect(
        page.getByText("Your key for Gemini is in this browser."),
      ).toBeVisible();
      await expect(page.locator("body")).not.toContainText(key);

      await page.goBack();
      await expect(bar(page).getByText(/is sent to Google/)).toBeVisible();
      await bar(page).getByRole("textbox").fill(asked);
      await bar(page).getByRole("textbox").press("Enter");
      await expect(
        bar(page).getByRole("status", { name: "Result" }),
      ).toHaveText(said);
      await expect(
        bar(page).getByRole("button", {
          name: `Light: Exposure ${exposure.toFixed(2)}`,
        }),
      ).toBeVisible();
      await expect.poll(() => picture(page, camera.name)).not.toBe(before);

      expect(sent.length).toBe(3);
      expect(sent[1]?.body).toContain(asked);
      for (const { host, body } of sent) {
        expect(host).toBe("generativelanguage.googleapis.com");
        expect(body).not.toContain(key);
        expect(body).not.toContain(camera.name);
      }
    });
  });
}

test("a key that its provider refuses is not kept, and Fade says so", async ({
  page,
}) => {
  const [key, other] = await generated("Keys", fc.tuple(keys, keys));
  await playProviders(page, { key, answers: [] });
  await page.goto("/settings#ask");
  await addKey(page, "Claude", other);
  await expect(alert(page)).toContainText("not a key of this provider");
  await addKey(page, "Claude", `sk-ant-api03-${other}`);
  await expect(alert(page)).toContainText("did not accept the key");
  await page.reload();
  await expect(page.getByRole("button", { name: "Add the key" })).toBeVisible();
});

test("a key can be removed, and is gone after that", async ({ page }) => {
  const key = `sk-ant-api03-${await generated("Key", keys)}`;
  await playProviders(page, { key, answers: [] });
  await page.goto("/settings#ask");
  await addKey(page, "Claude", key);
  await page.getByRole("button", { name: "Forget my key" }).click();
  await expect(page.getByRole("button", { name: "Add the key" })).toBeVisible();
  const stored = await page.evaluate(() => JSON.stringify({ ...localStorage }));
  expect(stored).not.toContain(key);
});
