import { Buffer } from "node:buffer";
import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import * as fc from "fast-check";
import { signIn } from "../testings/people";
import { getLink } from "../testings/sending";

/** Handing over the link, now and another day. */

test("a link can be copied when it is made, and again from the list", async ({
  browser,
  context,
  page,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const copied = () => page.evaluate(() => navigator.clipboard.readText());
  const name = await generated(
    "The file",
    fc.stringMatching(/^[a-zéàü]{3,12}\.txt$/),
  );
  await signIn(page);
  await expect(async () => {
    await page.goto("/", { waitUntil: "networkidle" });
    await expect(
      page.getByRole("button", { name: "Choose files" }),
    ).toBeVisible({ timeout: 10_000 });
  }).toPass({ timeout: 60_000 });
  await page.locator('input[type="file"]').setInputFiles({
    name,
    mimeType: "text/plain",
    buffer: Buffer.from(name),
  });
  await getLink(page).click();
  await page.getByRole("button", { name: "Copy link" }).click();
  await expect(page.getByRole("button", { name: "Copied!" })).toBeVisible();
  const link = await copied();

  await page.evaluate(() => navigator.clipboard.writeText(""));
  await page.goto("/", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: `Copy the link to ${name}` }).click();
  await expect.poll(copied).toBe(link);

  const receiver = await (await browser.newContext()).newPage();
  await receiver.goto(link);
  await expect(receiver.getByText("Download ready")).toBeVisible();
});
