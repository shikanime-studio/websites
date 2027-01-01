import type { Answer } from "../testings/browser-model";
import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import * as fc from "fast-check";
import { answer, ask } from "../testings/ask";
import { takeModel } from "../testings/browser-model";
import { fixture, openAsk, openFolder, settled } from "../testings/folder";
import { openModule } from "../testings/live";
import { playSignIn, signedIn } from "../testings/provider";

/** Modules with a panel: what they may do is the person's to say. */

const camera = fixture("_DSC0385.JPG");
const words = fc.stringMatching(/^[A-Z][a-z]{3,9} [a-z]{3,9}$/);
const names = fc.uniqueArray(words, { minLength: 5, maxLength: 5 });

interface Written {
  readonly label: string;
  readonly text: string;
  readonly button: string;
  readonly needs?: readonly string[];
}

const codeOf = ({
  label,
  text,
  button,
  needs = ["look", "edit"],
}: Written) => `define({
  id: "trial", label: ${JSON.stringify(label)}, needs: ${JSON.stringify(needs)},
  async start(fade) {
    const say = (text) => fade.show([
      { text },
      { button: ${JSON.stringify(button)}, needs: "edit",
        press: () => fade.edit({ light: { exposure: 1 } }) },
      { button: "Measure", needs: "look", press: async () => {
        const { width, height } = await fade.look();
        await say("Saw " + (width > 0 && height > 0));
      } },
    ]);
    await say(${JSON.stringify(text)});
  },
});`;

for (const [device, viewport] of [
  ["computer", { width: 1280, height: 800 }],
  ["phone", { width: 390, height: 780 }],
] as const) {
  test(`a module of a file asks before it changes a photo, on a ${device}`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    const [label = "", text = "", button = ""] = await generated("Live", names);
    await openModule(page, "const nothing = 1;");
    await expect(page.getByRole("alert")).toBeVisible({ timeout: 60000 });
    await openModule(page, codeOf({ label, text, button }));
    await expect(
      page.getByRole("heading", { name: label, exact: true }),
    ).toBeVisible({ timeout: 60000 });
    const mayEdit = page.getByRole("switch", {
      name: "Change how your photos are edited",
    });
    await expect(mayEdit).not.toBeChecked();

    await openFolder(page, [camera]);
    const press = page.getByRole("button", { name: button, exact: true });
    if (device === "phone") {
      await page.getByRole("tab", { name: label, exact: true }).click();
    }
    await expect(page.getByText(text, { exact: true })).toBeVisible();
    // A photo is drawn as large as its place, which a panel makes smaller.
    const before = await settled(page, camera.name);
    await press.click();
    const question = page.getByRole("group", {
      name: `Let ${label} change how your photos are edited?`,
    });
    await expect(question).toContainText("You can undo what it changes.");
    expect(await settled(page, camera.name)).toEqual(before);
    await question.getByRole("button", { name: "Always" }).click();
    await expect(question).toBeHidden();
    await expect
      .poll(() => settled(page, camera.name), { timeout: 40000 })
      .not.toEqual(before);

    await page.getByRole("button", { name: "Measure" }).click();
    await page
      .getByRole("group", { name: `Let ${label} see your photos?` })
      .getByRole("button", { name: "No", exact: true })
      .click();
    await expect(page.getByRole("button", { name: "Measure" })).toBeDisabled();

    // What was said is on its page, to change.
    await page.getByRole("link", { name: "What it may do" }).click();
    await expect(mayEdit).toBeChecked();
    const mayLook = page.getByRole("switch", { name: "See your photos" });
    await expect(mayLook).not.toBeChecked();
    await mayLook.click();
    await mayEdit.click();
    await page.goBack();
    await expect(press).toBeDisabled();
    await page.getByRole("button", { name: "Measure" }).click();
    await expect(page.getByText("Saw true")).toBeVisible();

    await page.getByRole("link", { name: "What it may do" }).click();
    await page.getByRole("button", { name: `Delete ${label}` }).click();
    await page
      .getByRole("alertdialog")
      .getByRole("button", { name: `Delete ${label}` })
      .click();
    await page.goto("/modules");
    await expect(page.getByRole("link", { name: label })).toHaveCount(0);
  });
}

test("the assistant makes a module, which is there once it is kept", async ({
  page,
  context,
}) => {
  const [[label = "", text = "", button = "", said = "", wanted = ""], key] =
    await generated(
      "Made",
      fc.tuple(
        names,
        fc.stringMatching(/^[0-9a-f]{64}$/).map((rest) => `sk-or-v1-${rest}`),
      ),
    );
  const use = (written: Partial<Written>): Answer => ({
    calls: [
      {
        tool: "make_module",
        input: { code: codeOf({ label, text, button, ...written }), said },
      },
    ],
    say: "",
  });
  await takeModel(context);
  await playSignIn(context, "OpenRouter", {
    ...{ key, code: "c".repeat(30) },
    answers: [
      // It gets no address, and nobody sees that it tried.
      use({ needs: ["network:example.com"] }),
      ...[use({}), { calls: [], say: "Done" }],
    ],
  });
  await page.goto("/settings?section=ai");
  await signedIn(page, "OpenRouter");
  await openFolder(page, [camera]);
  await settled(page, camera.name);
  await openAsk(page);
  await ask(page, wanted);
  const made = answer(page).getByRole("group", {
    name: `New module: ${label}`,
  });
  await expect(made).toContainText(said, { timeout: 40000 });
  await expect(made).toHaveCount(1);
  await expect(made).toContainText("See your photos");
  await expect(page.getByText(text, { exact: true })).toHaveCount(0);
  await made.getByRole("button", { name: "Keep" }).click();
  await expect(page.getByText(text, { exact: true })).toBeVisible();
  await page.goto("/modules");
  await page.getByRole("link", { name: label, exact: true }).click();
  await expect(page.getByText("Made by the assistant.")).toBeVisible();
});
