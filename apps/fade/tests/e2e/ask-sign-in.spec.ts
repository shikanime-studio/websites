import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import * as fc from "fast-check";
import { takeModel } from "./browser-model";
import { fixture, openFolder, picture, settled } from "./folder";
import { playOpenRouter } from "./provider";

/** Asking for an edit after signing in for a model, with no key to copy. */

const camera = fixture("_DSC0385.JPG");
const words = fc.stringMatching(/^[A-Z][a-z]{3,9}( [a-z]{3,9}){1,3}$/);
const keys = fc.stringMatching(/^sk-or-v1-[0-9a-f]{64}$/);
const codes = fc.stringMatching(/^[\w-]{20,40}$/);
const amount = fc.integer({ min: 20, max: 80 }).map((cents) => cents / 100);

const bar = (page: Page) =>
  page.getByRole("region", { name: "Ask for an edit" });
const signIn = (page: Page) =>
  page.getByRole("link", { name: "Sign in with OpenRouter" });
const isIn = "You are signed in with OpenRouter.";

/** Presses the button, and gives the tab that it opened. */
async function pressed(page: Page) {
  const opened = page.waitForEvent("popup");
  await signIn(page).click();
  return opened;
}

test.beforeEach(({ context }) => takeModel(context));

for (const [device, viewport] of [
  ["computer", { width: 1280, height: 800 }],
  ["phone", { width: 390, height: 700 }],
] as const) {
  test.describe(`on a ${device}`, () => {
    test.use({ viewport, hasTouch: device === "phone" });

    test("signing in makes asking work, and the photo stays open", async ({
      page,
      context,
    }) => {
      const [key, code, exposure, asked, said] = await generated(
        "Sign in",
        fc.tuple(keys, codes, amount, words, words),
      );
      const sent = await playOpenRouter(context, {
        ...{ key, code },
        answers: [
          { calls: [{ tool: "adjust_light", input: { exposure } }], say: "" },
          { calls: [], say: said },
        ],
      });
      await openFolder(page, [camera]);
      const before = await settled(page, camera.name);
      await page
        .getByRole("banner")
        .getByRole("button", { name: "Ask for an edit" })
        .click();
      await bar(page).getByRole("link", { name: "Use another model" }).click();

      const other = await pressed(page);
      await expect(other.getByText(/You can close this tab/)).toBeVisible();
      expect(other.url()).not.toContain(code);
      await other.close();
      await expect(page.getByText(isIn)).toBeVisible();

      await page.goBack();
      await expect(bar(page).getByText(/is sent to OpenRouter/)).toBeVisible();
      await bar(page).getByRole("textbox").fill(asked);
      await bar(page).getByRole("textbox").press("Enter");
      await expect(
        bar(page).getByRole("status", { name: "Result" }),
      ).toHaveText(said);
      await expect.poll(() => picture(page, camera.name)).not.toBe(before);

      expect(sent.length).toBe(3);
      expect(sent[1]?.body).toContain(asked);
      for (const { body } of sent) {
        expect(body).not.toContain(key);
        expect(body).not.toContain(camera.name);
      }
    });
  });
}

test("one can sign out, and the browser forgets the key", async ({
  page,
  context,
}) => {
  const [key, code] = await generated("Sign out", fc.tuple(keys, codes));
  await playOpenRouter(context, { key, code, answers: [] });
  await page.goto("/settings?section=ask");
  const other = await pressed(page);
  await other.getByRole("link", { name: "Go to the settings" }).click();
  await expect(other.getByText(isIn)).toBeVisible();
  await other.getByRole("button", { name: "Sign out" }).click();
  for (const tab of [other, page]) await expect(signIn(tab)).toBeVisible();
  const stored = await page.evaluate(() => JSON.stringify({ ...localStorage }));
  expect(stored).not.toContain(key);
});

test("calling it off, or a link from elsewhere, signs nobody in", async ({
  page,
  context,
}) => {
  const [key, code] = await generated("Called off", fc.tuple(keys, codes));
  const sent = await playOpenRouter(context, {
    ...{ key, code, answers: [], agrees: false },
  });
  await page.goto("/settings?section=ask");
  const other = await pressed(page);
  await expect(other.getByRole("alert")).toContainText("were not signed in");
  await other.goto(`/signed-in?code=${code}&state=${code}`);
  await expect(other.getByRole("alert")).toContainText("did not start in this");
  expect(sent).toEqual([]);
  await expect(signIn(page)).toBeVisible();
});
