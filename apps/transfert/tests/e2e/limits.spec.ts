import type { Page } from "@playwright/test";
import { Buffer } from "node:buffer";
import { truncateSync, writeFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import * as fc from "fast-check";
import { signIn } from "./people";
import { getLink, openSending, ready } from "./sending";

/** What a link does not hold, and how someone finds out. */

const file = (name: string, size: number) => ({
  name,
  mimeType: "application/octet-stream",
  buffer: Buffer.alloc(size, 1),
});

const input = (page: Page) => page.locator('input[type="file"]');
const live = (page: Page) => page.getByRole("button", { name: /^Revoke / });

test.beforeEach(async ({ page }) => {
  await signIn(page);
  await openSending(page);
});

/** After what was refused, something that fits still goes. */
async function sendsWhatFits(page: Page) {
  await expect(live(page)).toHaveCount(0);
  await page.reload({ waitUntil: "networkidle" });
  await input(page).setInputFiles(file("fits.bin", 10));
  await getLink(page).click();
  await expect(ready(page)).toBeVisible();
}

test("more files than a link holds are refused, with how many it holds", async ({
  page,
}) => {
  const count = await generated("How many", fc.integer({ min: 51, max: 80 }));
  await input(page).setInputFiles(
    Array.from({ length: count }, (_, index) => file(`${index}.bin`, 1)),
  );
  await expect(page.getByText("A link holds up to 50 files.")).toBeVisible();
  await expect(getLink(page)).toBeDisabled();
  await sendsWhatFits(page);
});

test("as many files as a link holds are sent", async ({ page }) => {
  await input(page).setInputFiles(
    Array.from({ length: 50 }, (_, index) => file(`${index}.bin`, 1)),
  );
  await getLink(page).click();
  await expect(ready(page)).toBeVisible({ timeout: 30_000 });
});

test("a file without anything in it is named, and holds up the others", async ({
  page,
}) => {
  const [empty, full] = await generated(
    "The files",
    fc.uniqueArray(fc.stringMatching(/^[a-z]{3,12}\.bin$/), {
      minLength: 2,
      maxLength: 2,
    }),
  );
  await input(page).setInputFiles([file(full!, 5), file(empty!, 0)]);
  await expect(page.getByText(`${empty!} is empty.`)).toBeVisible();
  await expect(getLink(page)).toBeDisabled();
  // Without it, the other goes.
  await page.getByRole("button", { name: `Leave out ${empty!}` }).click();
  await getLink(page).click();
  await expect(ready(page)).toBeVisible();
});

test("files that are too large together are refused, with the limit", async ({
  page,
}, testInfo) => {
  // Two that would each fit.
  const large = ["one", "two"].map((name) => {
    const path = testInfo.outputPath(`${name}.bin`);
    writeFileSync(path, "");
    truncateSync(path, 60 * 1024 * 1024);
    return path;
  });
  await input(page).setInputFiles(large);
  await expect(page.getByText("These files are too large.")).toBeVisible();
  await expect(page.getByText(/up to 100\s?MB/)).toBeVisible();
  await sendsWhatFits(page);
});

test("when Transfert itself is full, that is what it says", async ({
  page,
}) => {
  // The other tests need room, so only the answer is made up.
  await page.route("**/transfers", (route) =>
    route.request().method() === "POST"
      ? route.fulfill({
          status: 409,
          json: { _tag: "TransferRefused", reason: "studioFull" },
        })
      : route.fallback(),
  );
  await input(page).setInputFiles(file("a.bin", 10));
  await getLink(page).click();
  await expect(
    page.getByText("Transfert is full at the moment."),
  ).toBeVisible();
  await page.unrouteAll();
  await sendsWhatFits(page);
});
