import { Buffer } from "node:buffer";
import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import * as fc from "fast-check";
import { NAME, signIn } from "../testings/sign-in";

/** How much someone uses, which Transfert really answers here. */

const transfert = "http://localhost:5173";

test("someone sees how much of Transfert they use, on a phone", async ({
  context,
  page,
}) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 320, height: 640 });
  await context.route("https://accounts.google.com/**", (route) =>
    route.abort(),
  );
  await signIn(page);
  await page.goto("/settings");
  await page.getByRole("link", { name: /^Your room in every app/ }).click();
  const app = page.getByRole("region", { name: "Transfert" });
  // Nothing yet, and all of it left.
  await expect(app.getByText("0B of 512MB")).toBeVisible({ timeout: 20_000 });
  await expect(app.getByRole("progressbar")).toHaveCount(1);

  const kilobytes = await generated(
    "How much",
    fc.integer({ min: 2, max: 99 }),
  );
  await page.goto(transfert);
  await page
    .frameLocator("iframe[title='Sign in']")
    .getByRole("button", { name: `Continue as ${NAME}` })
    .click({ timeout: 20_000 });
  const send = page.locator('input[type="file"]');
  const getLink = page.getByRole("button", { name: "Get a link" });
  await expect(async () => {
    await send.setInputFiles({
      name: "a.bin",
      mimeType: "application/octet-stream",
      buffer: Buffer.alloc(kilobytes * 1024, 1),
    });
    await expect(getLink).toBeEnabled({ timeout: 5000 });
  }).toPass({ timeout: 40_000 });
  await getLink.click();
  await expect(page.getByText("Link ready")).toBeVisible();

  await page.goto("/settings/usage");
  await expect(app.getByText(`${String(kilobytes)}kB of 512MB`)).toBeVisible();
  await expect(app.getByText("There is room again when")).toBeVisible();
  const width = await page.evaluate(() => document.body.scrollWidth);
  expect(width).toBeLessThanOrEqual(320);
});
