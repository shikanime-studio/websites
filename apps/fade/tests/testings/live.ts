import type { Page } from "@playwright/test";
import { Buffer } from "node:buffer";

/** Opens the file of a module that has this code, on the page for modules. */
export async function openModule(page: Page, code: string): Promise<void> {
  await page.goto("/modules");
  const chosen = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Open a module" }).click();
  await (
    await chosen
  ).setFiles({
    ...{ name: "module.js", mimeType: "text/javascript" },
    buffer: Buffer.from(code),
  });
}

interface Lighter {
  readonly label: string;
  /** What the tool is for. */
  readonly hint: string;
  /** How long it takes before it edits, in milliseconds. */
  readonly wait?: number;
}

/** The code of a module with one tool, `module_trial_lighter` to assistants. */
export const lighterModule = ({ label, hint, wait = 0 }: Lighter) => `define({
  id: "trial", label: ${JSON.stringify(label)}, needs: ["edit"],
  tools: [{
    name: "lighter", hint: ${JSON.stringify(hint)},
    takes: { much: { min: 0, max: 2 } },
    async run(fade, { much }) {
      await new Promise((done) => setTimeout(done, ${wait}));
      await fade.edit({ light: { exposure: much } });
      return "Lighter by " + much;
    },
  }],
});`;
