import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import { expectFitForPhone, phone } from "@shikanime-studio/config/phone-page";
import { loseCalls } from "../testings/calls";
import {
  field,
  sendAsSomeoneNew,
  smallFiles,
  words,
} from "../testings/sending";

/** What goes wrong is said, with what helps, and loses nothing. */

test.use(phone());

test("links that can't be read are not shown as none", async ({ page }) => {
  await sendAsSomeoneNew(page, await generated("The files", smallFiles(1, 1)));
  const names = await generated("Another name", words);
  // Without the copy on the device, which would be shown instead.
  await page.evaluate(async () => {
    for (const { name } of await indexedDB.databases()) {
      if (name) indexedDB.deleteDatabase(name);
    }
  });
  await loseCalls(page, "listMyTransfers");
  await page.goto("/", { waitUntil: "networkidle" });
  await expect(page.getByRole("alert")).toContainText("Nothing answered.");
  await expectFitForPhone(page);
  await page.unroute("**/rpc/");

  await page.reload({ waitUntil: "networkidle" });
  await expect(page.getByRole("alert")).toBeHidden();
  await page.getByRole("button", { name: /^Change / }).click();
  const dialog = page.getByRole("dialog", { name: "Change link" });
  await field(page, "Name").fill(names);
  // As when the session ended in another tab.
  await page.context().clearCookies();
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(
    page.locator("[data-toast-id]", { hasText: "You are signed out." }),
  ).toBeVisible();
  await expect(field(page, "Name")).toHaveValue(names);
});
