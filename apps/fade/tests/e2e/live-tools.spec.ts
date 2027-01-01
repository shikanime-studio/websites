import type { Answer } from "../testings/browser-model";
import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import * as fc from "fast-check";
import { answer, ask, bar } from "../testings/ask";
import { takeModel } from "../testings/browser-model";
import { fixture, openAsk, openFolder, settled } from "../testings/folder";
import { lighterModule, openModule } from "../testings/live";
import { playSignIn, signedIn } from "../testings/provider";

/** Modules that are tools: the assistant calls them, and the person allows it. */

const camera = fixture("_DSC0385.JPG");
/** Has the tool of the module make the photo lighter. */
const lighten = (much: number): Answer => ({
  calls: [{ tool: "module_trial_lighter", input: { much } }],
  say: "",
});
const words = fc.stringMatching(/^[A-Z][a-z]{3,9} [a-z]{3,9}$/);

test("the assistant makes a tool, and uses it once the person allows it", async ({
  page,
  context,
}) => {
  const [[label = "", hint = "", said = "", wanted = ""], key] =
    await generated(
      "Tool",
      fc.tuple(
        fc.uniqueArray(words, { minLength: 4, maxLength: 4 }),
        fc.stringMatching(/^[0-9a-f]{64}$/).map((rest) => `sk-or-v1-${rest}`),
      ),
    );
  const written = { code: lighterModule({ label, hint }), said };
  const done: Answer = { calls: [], say: "Done" };
  await takeModel(context);
  const sent = await playSignIn(context, "OpenRouter", {
    ...{ key, code: "c".repeat(30) },
    answers: [
      ...[{ calls: [{ tool: "make_module", input: written }], say: "" }, done],
      ...[lighten(1), done],
    ],
  });
  await page.goto("/settings?section=ai");
  await signedIn(page, "OpenRouter");
  await openFolder(page, [camera]);
  const before = await settled(page, camera.name);
  await openAsk(page);
  await ask(page, wanted);
  const made = answer(page).getByRole("group", {
    name: `New module: ${label}`,
  });
  await expect(made).toContainText(hint, { timeout: 40000 });
  await made.getByRole("button", { name: "Keep" }).click();
  await expect(made.getByRole("button", { name: "Keep" })).toHaveCount(0);

  await ask(page, wanted);
  const question = page.getByRole("group", {
    name: `Let ${label} change how your photos are edited?`,
  });
  await expect(question).toHaveCount(1, { timeout: 40000 });
  expect(await settled(page, camera.name)).toEqual(before);
  await question.getByRole("button", { name: "Only this time" }).click();
  await expect(
    page.getByText(`Module: ${label}`, { exact: true }),
  ).toBeVisible();
  await expect
    .poll(() => settled(page, camera.name), { timeout: 40000 })
    .not.toEqual(before);
  await expect.poll(() => JSON.stringify(sent)).toContain("Lighter by 1");

  await page.getByRole("button", { name: "Undo", exact: true }).last().click();
  await expect
    .poll(() => settled(page, camera.name), { timeout: 40000 })
    .toEqual(before);
});

test("a tool that goes on after Stop can't edit any more", async ({
  page,
  context,
}) => {
  const [[label = "", hint = "", wanted = ""], key] = await generated(
    "Late",
    fc.tuple(
      fc.uniqueArray(words, { minLength: 3, maxLength: 3 }),
      fc.stringMatching(/^[0-9a-f]{64}$/).map((rest) => `sk-or-v1-${rest}`),
    ),
  );
  await openModule(page, lighterModule({ label, hint, wait: 3000 }));
  const mayEdit = page.getByRole("switch", {
    name: "Change how your photos are edited",
  });
  await mayEdit.click({ timeout: 60000 });
  await expect(mayEdit).toBeChecked();
  await takeModel(context);
  await playSignIn(context, "OpenRouter", {
    ...{ key, code: "c".repeat(30) },
    answers: [lighten(2), lighten(1), { calls: [], say: "Done" }],
  });
  await page.goto("/settings?section=ai");
  await signedIn(page, "OpenRouter");
  await openFolder(page, [camera]);
  const before = await settled(page, camera.name);
  await openAsk(page);
  await ask(page, wanted);
  const used = page.getByText(`Module: ${label}`, { exact: true });
  await expect(used).toHaveCount(1, { timeout: 40000 });
  await bar(page).getByRole("button", { name: "Stop" }).click();
  await expect(bar(page).getByRole("button", { name: "Stop" })).toHaveCount(0);
  // What was stopped is not shown as done.
  await expect(used).toHaveCount(0);

  // The second call takes as long, so the first would have edited by then.
  await ask(page, wanted);
  await expect(used).toHaveCount(1, { timeout: 40000 });
  await expect
    .poll(() => settled(page, camera.name), { timeout: 40000 })
    .not.toEqual(before);
  await page.getByRole("button", { name: "Undo", exact: true }).last().click();
  await expect
    .poll(() => settled(page, camera.name), { timeout: 40000 })
    .toEqual(before);
});

test("a module that only has tools says what they are for", async ({
  page,
}) => {
  const [label, hint] = await generated("Only", fc.tuple(words, words));
  await openModule(page, lighterModule({ label, hint }));
  await expect(
    page.getByRole("heading", { name: label, exact: true }),
  ).toBeVisible({ timeout: 60000 });
  await expect(page.getByText(hint, { exact: true })).toBeVisible();
});
