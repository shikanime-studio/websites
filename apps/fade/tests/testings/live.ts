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
