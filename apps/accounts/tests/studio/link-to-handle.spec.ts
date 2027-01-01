import type { Page } from "@playwright/test";
import { Buffer } from "node:buffer";
import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import { developmentSite } from "@shikanime-studio/design/ports";
import * as fc from "fast-check";
import { chooseHandle } from "../testings/links";
import { enterApp, person } from "../testings/people";

/**
 * Files go to someone by their handle, who never opened Transfert. Nothing
 * stands in for either app.
 */

const phone = { viewport: { width: 390, height: 844 } };
const bell = (page: Page) =>
  page.getByRole("banner").getByRole("button", { name: /^Notifications/ });

test("a link gets to who has a handle", async ({ browser }) => {
  test.setTimeout(400_000);
  const handle = `p${randomUUID().slice(0, 8)}`;
  const title = await generated(
    "The name",
    fc.stringMatching(/^[A-Z][a-z]{5,9}$/),
  );
  const other = await person(browser, phone);
  const sender = await person(browser, phone);
  const { page } = sender;

  await test.step("someone chooses a handle", () =>
    chooseHandle(other.page, handle));

  await test.step("files are sent to it, and to one that nobody has", async () => {
    await enterApp(sender, "transfert");
    await page
      .locator("input[type=file]")
      .first()
      .setInputFiles({
        name: "notes.txt",
        mimeType: "text/plain",
        buffer: Buffer.from(title),
      });
    const to = page.getByRole("textbox", { name: "Send it to" });
    await to.fill(`${handle}-x`);
    await to.press("Enter");
    await to.fill(`@${handle}`);
    await page.getByRole("textbox", { name: "Name" }).fill(title);
    await page.getByRole("button", { name: "Send", exact: true }).click();
    const sent = page.getByRole("list", { name: "Sent to" });
    await expect(sent.getByRole("listitem")).toHaveText(
      [
        `@${handle}Sent to their notifications.`,
        `@${handle}-xNot sent: nobody has this handle.`,
      ],
      { timeout: 60_000 },
    );
  });

  await test.step("they find it in their notifications, and open it", async () => {
    await other.page.goto(developmentSite("accounts"));
    await expect(bell(other.page)).toHaveAccessibleName("Notifications: 1", {
      timeout: 60_000,
    });
    await bell(other.page).click();
    await other.page.getByText(`${sender.name} sent you files`).first().click();
    await other.page.waitForURL(`${developmentSite("transfert")}/t/**`);
    await expect(other.page.getByRole("heading", { name: title })).toBeVisible({
      timeout: 60_000,
    });
  });
});
