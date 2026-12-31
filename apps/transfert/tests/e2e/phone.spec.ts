import { Buffer } from "node:buffer";
import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import {
  expectFitForPhone,
  phone,
  testOnPhones,
} from "@shikanime-studio/config/phone-page";
import { answerShareSheet } from "@shikanime-studio/config/share-sheet";
import * as fc from "fast-check";
import { DriveOwner, signIn } from "./people";
import { getLink } from "./sending";

/** Sending files from a phone, where a link goes on through its own sheet. */

test.use(phone());

testOnPhones(["/", "/settings", "/legal/privacy", "/whats-new"]);

test("the drive fits the narrowest phone", async ({ page }) => {
  await signIn(page, DriveOwner);
  await page.setViewportSize({ width: 320, height: 640 });
  for (const address of ["/drive", "/projects"]) {
    await page.goto(address);
    await expectFitForPhone(page);
  }
});

test("a new link goes to a friend through the phone's own sheet", async ({
  page,
}) => {
  const shared = await answerShareSheet(page);
  const name = await generated(
    "The file",
    fc.stringMatching(/^[a-z]{3,12}\.txt$/),
  );
  await signIn(page);
  await page.goto("/", { waitUntil: "networkidle" });
  await page.locator('input[type="file"]').setInputFiles({
    name,
    mimeType: "text/plain",
    buffer: Buffer.from(name),
  });
  await expectFitForPhone(page);
  await getLink(page).click();
  const share = page.getByRole("button", { name: "Share", exact: true });
  await share.tap();
  const link = await page.locator("code").textContent();
  await expect.poll(shared).toEqual([link]);
  await expectFitForPhone(page);
});
