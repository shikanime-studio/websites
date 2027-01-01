import type { Page } from "@playwright/test";
import type { Answer } from "../testings/browser-model";
import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import * as fc from "fast-check";
import { answer, ask } from "../testings/ask";
import { takeModel } from "../testings/browser-model";
import {
  fixture,
  lookOf,
  openAsk,
  openFolder,
  SizesDiffer,
} from "../testings/folder";
import { playSignIn, signedIn } from "../testings/provider";

/** What the assistant makes when Fade lacks it, and who decides of it. */

const camera = fixture("_DSC0385.JPG");
const words = fc.stringMatching(/^[A-Z][a-z]{3,9}( [a-z]{3,9}){1,2}$/);
const code = readFileSync(
  new URL(
    "../../../../packages/effects/listed/scanlines/effect.ts",
    import.meta.url,
  ),
  "utf8",
);

const use = (
  tool: string,
  input: Answer["calls"][number]["input"],
): Answer => ({ calls: [{ tool, input }], say: "" });
const say = (text: string): Answer => ({ calls: [], say: text });
const button = (page: Page, name: string) =>
  answer(page).getByRole("button", { name, exact: true });

for (const [device, viewport] of [
  ["computer", { width: 1280, height: 800 }],
  ["phone", { width: 390, height: 780 }],
] as const) {
  test(`an effect is offered, and only there once it is kept, on a ${device}`, async ({
    page,
    context,
  }) => {
    await page.setViewportSize(viewport);
    const [label, said, wanted, skill, key] = await generated(
      "Made",
      fc.tuple(
        ...[words, words, words, words],
        fc.stringMatching(/^[0-9a-f]{64}$/).map((rest) => `sk-or-v1-${rest}`),
      ),
    );
    const named = code.replace(
      'label: "Scan lines"',
      `label: ${JSON.stringify(label)}`,
    );
    const shown = { strength: 1 };
    const right = use("make_effect", { code: named, said, shown });
    await takeModel(context);
    await playSignIn(context, "OpenRouter", {
      ...{ key, code: "c".repeat(30) },
      answers: [
        // Its mistake is its own to mend: nobody sees it.
        use("make_effect", { code: "export default 1;", said, shown }),
        ...[right, say("Done"), right, say("Done")],
        use("make_skill", {
          ...{ title: skill, description: wanted, instructions: said, said },
        }),
        say("Done"),
      ],
    });
    await page.goto("/settings?section=ai");
    await signedIn(page, "OpenRouter");
    await openFolder(page, [camera]);
    // On a phone, what opens makes the photo smaller.
    const changed = await lookOf(page, camera.name);
    await openAsk(page);

    await ask(page, wanted);
    const made = answer(page).getByRole("group", {
      name: `New effect: ${label}`,
    });
    await expect(made).toContainText(said, { timeout: 40000 });
    await expect(made).toHaveCount(1);
    await expect(made.locator("[aria-busy=false]")).toBeVisible();
    await button(page, "Undo").click();
    await expect(made).toContainText("Not kept");
    expect(await changed()).toBeLessThan(SizesDiffer);

    await ask(page, wanted);
    await expect(button(page, "Keep")).toBeVisible({ timeout: 40000 });
    await button(page, "Keep").click();
    await expect(made).toContainText("Kept in your modules");
    await expect.poll(changed, { timeout: 40000 }).toBeGreaterThan(SizesDiffer);

    await ask(page, wanted);
    await button(page, "Keep").click();
    await expect(answer(page)).toContainText("Kept in your skills");
    await page.goto("/settings?section=ai");
    const row = page.getByRole("region", { name: "Skills", exact: true });
    await expect(row).toContainText(skill);
    await expect(row).toContainText("Made by the assistant.");
    await page.goto("/modules");
    await page.getByRole("link", { name: label, exact: true }).click();
    await expect(page.getByText("Made by the assistant.")).toBeVisible();
  });
}
