import type { Page } from "@playwright/test";
import type { Answer } from "../testings/browser-model";
import { Buffer } from "node:buffer";
import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import * as fc from "fast-check";
import { answer, ask } from "../testings/ask";
import { giveModel, takeModel } from "../testings/browser-model";
import { fixture, openAsk, openFolder, settled } from "../testings/folder";
import { playSignIn, signedIn } from "../testings/provider";

/** What the assistant remembers, and what it can read up on. */

const camera = fixture("_DSC0385.JPG");
const words = fc.stringMatching(/^[A-Z][a-z]{3,9}( [a-z]{3,9}){2,3}$/);
const Settings = "/settings?section=ai";

const say = (text: string): Answer => ({ calls: [], say: text });
const use = (
  tool: string,
  input: Answer["calls"][number]["input"],
): Answer => ({
  calls: [{ tool, input }],
  say: "",
});
const group = (page: Page, name: string) =>
  page.getByRole("region", { name, exact: true });

async function startChat(page: Page) {
  await openFolder(page, [camera]);
  await settled(page, camera.name);
  await openAsk(page);
}

for (const [device, viewport] of [
  ["computer", { width: 1280, height: 800 }],
  ["phone", { width: 390, height: 780 }],
] as const) {
  test(`what is to be remembered is, until it is deleted, on a ${device}`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    const [note, said] = await generated("Note", fc.tuple(words, words));
    await giveModel(page, {
      state: "available",
      answers: [use("remember", { text: note }), say(said)],
    });
    await startChat(page);
    await ask(page, `Remember: ${note}`);
    await expect(answer(page)).toContainText(`Noted: ${note}`);
    await expect(answer(page)).toContainText(said);

    await page.goto(Settings);
    const notes = group(page, "What it remembers");
    await expect(notes).toContainText(note);
    await notes.getByRole("button", { name: `Forget “${note}”` }).click();
    await expect(notes).toContainText("Nothing yet");
    await page.reload();
    await expect(notes).toContainText("Nothing yet");
  });

  test(`a skill of one's own is read when it is needed, on a ${device}`, async ({
    page,
    context,
  }) => {
    await page.setViewportSize(viewport);
    const [title, when, how, fromFile, key, said] = await generated(
      "Skill",
      fc.tuple(
        ...[words, words, words, words],
        fc.stringMatching(/^[0-9a-f]{64}$/).map((rest) => `sk-or-v1-${rest}`),
        words,
      ),
    );
    const name = title.toLowerCase().replaceAll(" ", "-");
    await takeModel(context);
    const sent = await playSignIn(context, "OpenRouter", {
      ...{ key, code: "c".repeat(30) },
      answers: [use("use_skill", { name }), say(said)],
    });
    await page.goto(Settings);
    await signedIn(page, "OpenRouter");
    const skills = group(page, "Skills");
    await expect(skills).toContainText("Retouch a portrait");
    await skills.getByRole("button", { name: "Write a skill" }).click();
    const dialog = page.getByRole("dialog", { name: "Write a skill" });
    const save = dialog.getByRole("button", { name: "Save" });
    await dialog.getByLabel("Name").fill(title);
    await dialog.getByLabel("When to use it").fill(when);
    await expect(save).toBeDisabled();
    await dialog.getByLabel("What to do").fill(how);
    await save.click();
    await expect(dialog).toHaveCount(0);
    await expect(skills).toContainText(title);

    const field = skills.getByLabel("Add a file").and(page.locator("input"));
    const file = (text: string) => ({
      ...{ name: "SKILL.md", mimeType: "text/markdown" },
      buffer: Buffer.from(text),
    });
    await field.setInputFiles(file("Only words"));
    await expect(skills.getByRole("alert")).toContainText("not a skill");
    const head = `---\nname: from-a-file\ndescription: ${fromFile}\n---\n`;
    await field.setInputFiles(file(`${head}Do it.`));
    await expect(skills).toContainText(fromFile);

    await startChat(page);
    await ask(page, "Use it");
    await expect(answer(page)).toContainText(`Skill: ${title}`);
    await expect(answer(page)).toContainText(said);
    const [first = "", second = ""] = sent
      .map(({ body }) => body)
      .filter((body) => body.includes('"messages"'));
    // The names and when to use them at first, and what to do once it is read.
    for (const told of [name, when, fromFile]) expect(first).toContain(told);
    expect(first).not.toContain(how);
    expect(second).toContain(how);
  });
}

test("a skill is changed, and deleted once that is sure", async ({ page }) => {
  const [title, other] = await generated("Change", fc.tuple(words, words));
  await page.goto(Settings);
  const skills = group(page, "Skills");
  await skills.getByRole("button", { name: "Write a skill" }).click();
  const dialog = page.getByRole("dialog");
  for (const field of ["Name", "When to use it", "What to do"]) {
    await dialog.getByLabel(field).fill(title);
  }
  await dialog.getByRole("button", { name: "Save" }).click();
  await skills.getByRole("button", { name: `Change ${title}` }).click();
  await dialog.getByLabel("Name").fill(other);
  await dialog.getByRole("button", { name: "Save" }).click();
  await skills.getByRole("button", { name: `Delete ${other}` }).click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: `Delete ${other}` })
    .click();
  await expect(skills).not.toContainText(other);
  await page.reload();
  await expect(skills).toContainText("Black and white");
  await expect(skills).not.toContainText(other);
});
