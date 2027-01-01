import type { Page } from "@playwright/test";
import type { Program } from "@shikanime-studio/companion/testings/program";
import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { startProgram } from "@shikanime-studio/companion/testings/program";
import { generated } from "@shikanime-studio/config/generated";
import * as fc from "fast-check";
import { answer, ask, bar, field } from "../testings/ask";
import { giveModel, takeModel } from "../testings/browser-model";
import {
  fixture,
  openAsk,
  openFolder,
  picture,
  settled,
} from "../testings/folder";

/** Codex or Claude on the person's computer, in the chat of Fade. */

const camera = fixture("_DSC0385.JPG");
const secret = randomUUID();
const exposure = fc.integer({ min: 20, max: 80 }).map((cents) => cents / 100);
const words = fc.stringMatching(/^[A-Z][a-z]{3,9}( [a-z]{3,9}){1,3}$/);

let program: Program | undefined;

test.beforeEach(async ({ context }) => {
  await takeModel(context);
  await context.addInitScript((key) => {
    localStorage.setItem("studio-local-key", JSON.stringify(key));
  }, secret);
});

test.afterEach(async () => {
  await program?.stop();
  program = undefined;
});

const openModels = (page: Page) =>
  page
    .getByRole("button", { name: "Model" })
    .or(page.getByRole("combobox", { name: "Model" }))
    .click();

test("Codex edits the photo in Fade, once it may see it", async ({ page }) => {
  const [value, said] = await generated("Edit", fc.tuple(exposure, words));
  await openFolder(page, [camera]);
  await settled(page, camera.name);
  const before = await picture(page, camera.name);
  await openAsk(page);
  const steps = bar(page).getByRole("region", { name: "Use Codex or Claude" });
  await expect(steps).toContainText("nix run");
  await expect(field(page)).toHaveAttribute("contenteditable", "false");
  await steps.getByRole("button", { name: "Connect", exact: true }).click();
  await expect(steps).toContainText("Start this on your computer");
  program = await startProgram(["codex"], { secret });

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
  await program.stop();
  program = undefined;
  await expect(steps).toContainText("Start this on your computer");
  await expect(field(page)).toHaveAttribute("contenteditable", "false");
  program = await startProgram(["codex"], { secret });
  await expect(field(page)).toHaveAttribute("contenteditable", "true");
});

test("the list of models has those of this computer", async ({ page }) => {
  await page.goto("/settings?section=ai");
  await page.getByRole("button", { name: "Connect", exact: true }).click();
  program = await startProgram(["codex"], { secret });
  await expect(page.getByText("Connected.")).toBeVisible();
  await openModels(page);
  const options = page.getByRole("option");
  await expect(options.filter({ hasText: "Claude" })).toBeDisabled();
  await expect(options.filter({ hasText: "Codex" })).toBeEnabled();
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
  await bar(page).getByRole("button", { name: "Use Codex or Claude" }).click();
  await expect(bar(page)).toContainText("nix run");
  await ask(page, "Hello");
  await expect(answer(page)).toContainText(said);
});

test("without a key it is greyed, and Ask says nothing of it", async ({
  page,
}) => {
  await page.addInitScript(() => localStorage.removeItem("studio-local-key"));
  await page.goto("/settings?section=ai");
  await expect(page.getByText("Not ready yet.")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Connect", exact: true }),
  ).toBeDisabled();
  await openFolder(page, [camera]);
  await settled(page, camera.name);
  await openAsk(page);
  await expect(bar(page)).toContainText("Not set up");
  await expect(bar(page)).not.toContainText("nix run");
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
  const steps = bar(page).getByRole("region", { name: "Use Codex or Claude" });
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
