import type { Page } from "@playwright/test";
import { expect } from "@playwright/test";
import {
  allowNoProgram,
  shareKey,
} from "@shikanime-studio/config/connected-assistant";
import { generated } from "@shikanime-studio/config/generated";
import * as fc from "fast-check";
import { answer, ask, bar, field } from "../testings/ask";
import { giveModel, takeModel } from "../testings/browser-model";
import { test } from "../testings/companion";
import {
  fixture,
  openAsk,
  openFolder,
  picture,
  settled,
} from "../testings/folder";

/** Codex on the person's computer, in the chat of Fade. */

const camera = fixture("_DSC0385.JPG");
const exposure = fc.integer({ min: 20, max: 80 }).map((cents) => cents / 100);
const words = fc.stringMatching(/^[A-Z][a-z]{3,9}( [a-z]{3,9}){1,3}$/);

test.beforeEach(async ({ context }) => {
  await takeModel(context);
});

const openModels = (page: Page) =>
  page
    .getByRole("button", { name: "Model" })
    .or(page.getByRole("combobox", { name: "Model" }))
    .click();

test("Codex edits the photo in Fade, once it may see it", async ({
  companion,
  page,
}) => {
  const [value, said] = await generated("Edit", fc.tuple(exposure, words));
  await openFolder(page, [camera]);
  await settled(page, camera.name);
  const before = await picture(page, camera.name);
  await openAsk(page);
  const steps = bar(page).getByRole("region", { name: "Use Codex" });
  await expect(steps).toContainText("nix run");
  await expect(field(page)).toHaveAttribute("contenteditable", "false");
  await steps.getByRole("button", { name: "Connect", exact: true }).click();
  await expect(steps).toContainText("Start this on your computer");
  await companion.start(["codex"]);

  // Nothing is left to choose: it is the only model there.
  await expect(steps).toBeHidden();
  await ask(
    page,
    [
      'use view_photo {"photo":"on-screen"}',
      `use adjust_light {"exposure":${value}}`,
      `say ${said}`,
    ].join("; "),
  );
  await bar(page)
    .getByRole("group", { name: "Let OpenAI see your photos?" })
    .getByRole("button", { name: "Allow" })
    .click();
  await expect(answer(page)).toContainText(said);
  await expect.poll(() => picture(page, camera.name)).not.toBe(before);

  // Without the program it waits, greyed, and goes on once it is back.
  await companion.stop();
  await expect(steps).toContainText("Start this on your computer");
  await expect(field(page)).toHaveAttribute("contenteditable", "false");
  await companion.start(["codex"]);
  await expect(field(page)).toHaveAttribute("contenteditable", "true");
});

test("the list of models has those of this computer", async ({
  companion,
  page,
}) => {
  await page.goto("/settings?section=ai");
  await page.getByRole("button", { name: "Connect", exact: true }).click();
  await companion.start([]);
  await expect(page.getByText("Connected.")).toBeVisible();
  await openModels(page);
  const codex = page.getByRole("option").filter({ hasText: "Codex" });
  await expect(codex).toBeDisabled();
  await expect(codex).toContainText("Not installed");

  await companion.stop();
  await companion.start(["codex"]);
  await expect(codex).toBeEnabled();
});

test("who has a model is offered it, and asks without it", async ({ page }) => {
  const said = await generated("Answer", words);
  await giveModel(page, {
    state: "available",
    answers: [{ calls: [], say: said }],
  });
  await openFolder(page, [camera]);
  await settled(page, camera.name);
  await openAsk(page);
  await expect(bar(page)).not.toContainText("nix run");
  await bar(page).getByRole("button", { name: "Use Codex" }).click();
  await expect(bar(page)).toContainText("nix run");
  await ask(page, "Hello");
  await expect(answer(page)).toContainText(said);
});

test("without a key it is greyed, and Ask says nothing of it", async ({
  page,
}) => {
  await shareKey(page, null);
  await page.goto("/settings?section=ai");
  await expect(page.getByText("Sign in first.")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Connect", exact: true }),
  ).toBeDisabled();
  await openFolder(page, [camera]);
  await settled(page, camera.name);
  await openAsk(page);
  await expect(bar(page)).toContainText("Not set up");
  await expect(bar(page)).not.toContainText("nix run");
});

test("who let no program in yet is shown how to start one", async ({
  page,
}) => {
  await allowNoProgram(page);
  await openFolder(page, [camera]);
  await settled(page, camera.name);
  await openAsk(page);
  await expect(bar(page)).toContainText("nix run");
});

test("a browser that refuses says how to allow it", async ({ page }) => {
  await page.addInitScript(() => {
    navigator.permissions.query = () =>
      Promise.resolve(
        Object.assign(new EventTarget(), {
          ...{ name: "loopback-network", onchange: null },
          state: "denied" as const,
        }),
      );
  });
  await openFolder(page, [camera]);
  await settled(page, camera.name);
  await openAsk(page);
  const steps = bar(page).getByRole("region", { name: "Use Codex" });
  await steps.getByRole("button", { name: "Connect", exact: true }).click();
  await expect(steps).toContainText("Allow it in the settings of this site");
});

test.describe("on a phone", () => {
  test.use({
    ...{ viewport: { width: 360, height: 740 } },
    ...{ hasTouch: true, isMobile: true },
  });

  test("Ask has no steps that take a computer", async ({ page }) => {
    await openFolder(page, [camera]);
    await settled(page, camera.name);
    await openAsk(page);
    await expect(bar(page)).toContainText("Not set up");
    await expect(bar(page)).not.toContainText("nix run");
  });

  test("it is greyed, and says that it takes a computer", async ({ page }) => {
    await page.goto("/settings?section=ai");
    await expect(page.getByText("Only on a computer")).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Connect", exact: true }),
    ).toBeDisabled();
  });
});
