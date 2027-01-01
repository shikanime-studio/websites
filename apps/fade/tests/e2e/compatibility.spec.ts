import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { giveModel } from "../testings/browser-model";
import { fixture, openFolder, toProjects } from "../testings/folder";
import { expectWarned } from "../testings/troubles";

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
  const create = page.getByRole("button", { name: "New project" }).first();
  await expect(create).toBeEnabled();
  await expect(create).toHaveAccessibleDescription("");
});

test("a graphics card that is refused is told from no WebGPU", async ({
  context,
  page,
}) => {
  await openFolder(page, [fixture("_DSC0385.JPG")]);
  await context.route(/images\.worker/, async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      body: `navigator.gpu.requestAdapter = async () => null;\n${await response.text()}`,
    });
  });
  await page.reload();
  await expectWarned(
    page,
    "Color",
    /This browser has WebGPU, but not for this graphics card\./,
  );
});
