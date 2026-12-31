import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { troubleWith, warningSign } from "@shikanime-studio/config/attention";
import { giveModel } from "../testings/browser-model";
import { toProjects } from "../testings/folder";

/** Where all is well. What is missing is in any-browser.spec.ts. */

/** What was found in this browser, for who helps. */
async function report(page: Page, saying: RegExp) {
  const text = page.getByRole("textbox", { name: "The report" });
  // What was not tried yet is not known.
  await expect(async () => {
    await page.getByRole("button", { name: "Copy report" }).click();
    await expect(text).toHaveValue(saying, { timeout: 1000 });
  }).toPass();
}

test("nothing is said where everything works, and the report has it", async ({
  page,
}) => {
  await giveModel(page, { state: "available", answers: [] });
  await page.goto("/settings?section=troubleshooting");
  await report(page, /edits: yes \(\d+ px\)\n(?:[a-z]+: yes\n){5}[a-z]+: yes/);

  // It was all tried by now, so a warning would be there.
  await toProjects(page);
  await expect(warningSign(page)).toHaveCount(0);
});

test("a graphics card that is refused is told from no WebGPU", async ({
  context,
  page,
}) => {
  await context.route(/images\.worker/, async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      body: `navigator.gpu.requestAdapter = async () => null;\n${await response.text()}`,
    });
  });
  await page.goto("/");
  await expect(await troubleWith(page, "edits can't be shown")).toContainText(
    "This browser has WebGPU, but not for this graphics card.",
  );
});
