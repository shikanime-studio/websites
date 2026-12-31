import type { Page, TestInfo } from "@playwright/test";
import { Buffer } from "node:buffer";
import { readFileSync, statSync, truncateSync, writeFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import { ownBrowser } from "@shikanime-studio/config/own-browser";
import { developmentSite } from "@shikanime-studio/design/ports";
import * as fc from "fast-check";
import { answer, enterApp, person } from "../testings/people";
import { giveRoom } from "../testings/room";

/**
 * Files that someone keeps in Boites go behind a link of Transfert, and stay
 * where they are. Transfert, Boites and Accounts are all real.
 */

const slow = { timeout: 90_000 };

const file = fc.record({
  name: fc.stringMatching(/^[a-z]{6,12}\.txt$/),
  text: fc.stringMatching(/^[a-z ]{10,60}$/),
});
type File = typeof file extends fc.Arbitrary<infer A> ? A : never;

const payloadOf = ({ name, text }: File) => ({
  ...{ name, mimeType: "text/plain", buffer: Buffer.from(text) },
});

/** Puts them in Boites, by its own page. */
async function keep(page: Page, files: readonly File[]) {
  await page.goto(developmentSite("boites"));
  await page.getByLabel("Files to add").setInputFiles(files.map(payloadOf));
  for (const { name } of files) {
    await expect(page.getByText(name).first()).toBeVisible(slow);
  }
  // They show at once, and count once Boites has them.
  const bytes = files.reduce((sum, { text }) => sum + text.length, 0);
  await expect(page.getByText(`${String(bytes)}B of`)).toBeVisible(slow);
}

/** Chooses them in Transfert, which has to be allowed first. */
async function choose(page: Page, files: readonly File[]) {
  await page.getByRole("button", { name: "Choose from Boites" }).click();
  const dialog = page.getByRole("dialog");
  const asking = page.waitForEvent("popup");
  await dialog.getByRole("button", { name: "Connect Boites" }).click();
  await answer(await asking, "Allow");
  for (const { name } of files) {
    await dialog.getByRole("checkbox", { name }).check(slow);
  }
  await dialog.getByRole("button", { name: /^Add / }).click();
}

/** Two that would each fit in a link of Transfert, and don't together. */
const large = (testInfo: TestInfo) =>
  ["one.bin", "two.bin"].map((name) => {
    const path = testInfo.outputPath(name);
    writeFileSync(path, "");
    truncateSync(path, 60 * 1024 * 1024);
    return { name, path };
  });

const linkIn = async (page: Page) => {
  const link = page.getByText(/\/t\/[a-z0-9]{20}$/).first();
  await expect(link).toBeVisible(slow);
  return (await link.textContent()) ?? "";
};

test("files of Boites are sent with a link, and stay there", async ({
  browser,
}) => {
  test.setTimeout(600_000);
  const [first, second, mine] = await generated(
    "The files",
    fc.uniqueArray(file, {
      ...{ minLength: 3, maxLength: 3 },
      selector: ({ name }) => name,
    }),
  );
  if (!first || !second || !mine) throw new Error("There are three files");
  const sender = await person(browser);
  const { page } = sender;

  await test.step("they keep two files in Boites", async () => {
    await enterApp(sender, "boites");
    await giveRoom(sender);
    await keep(page, [first, second]);
  });

  const link =
    await test.step("they send them with one of theirs", async () => {
      await enterApp(sender, "transfert");
      await choose(page, [first, second]);
      await page
        .locator('input[type="file"]')
        .first()
        .setInputFiles(payloadOf(mine));
      await expect(page.getByText(/^3 files · /)).toBeVisible();
      await page.getByRole("button", { name: "Get a link" }).click();
      return linkIn(page);
    });

  await test.step("who has the link gets each, and all in a zip", async () => {
    const context = await ownBrowser(browser);
    const other = await context.newPage();
    await other.goto(link, { waitUntil: "networkidle" });
    for (const [at, { name, text }] of [first, second, mine].entries()) {
      await expect(other.getByText(name).first()).toBeVisible();
      const saving = other.waitForEvent("download");
      const path = `${new URL(link).pathname}/${String(at)}`;
      await other.evaluate((address) => {
        window.location.href = address;
      }, `/api${path}`);
      const saved = await saving;
      expect(saved.suggestedFilename()).toBe(name);
      expect(readFileSync(await saved.path(), "utf8")).toBe(text);
    }
    const saving = other.waitForEvent("download");
    await other.getByRole("link", { name: /^Download all/ }).click();
    const zip = readFileSync(await (await saving).path());
    for (const { name, text } of [first, second, mine]) {
      expect(zip.includes(name)).toBe(true);
      expect(zip.includes(text)).toBe(true);
    }

    // A page of Transfert reads the file where it is, to show it.
    await other.getByRole("button", { name: first.name }).first().click();
    await expect(other.getByText(first.text).first()).toBeVisible(slow);
    await context.close();
  });

  await test.step("the files are still in Boites, and the link ends", async () => {
    const path = `/api${new URL(link).pathname}/0`;
    const site = developmentSite("transfert");
    expect((await page.request.get(`${site}${path}`)).status()).toBe(200);
    await page.goto(site);
    await page
      .getByRole("button", { name: /^Revoke/ })
      .first()
      .click();
    await expect
      .poll(async () => (await page.request.get(`${site}${path}`)).status())
      .toBe(404);
    await page.goto(developmentSite("boites"));
    await expect(page.getByText(second.name).first()).toBeVisible(slow);
  });
});

test("files too large for Transfert go through Boites, and stay with the link", async ({
  browser,
}, testInfo) => {
  test.setTimeout(600_000);
  const sender = await person(browser);
  const { page } = sender;
  await enterApp(sender, "boites");
  await giveRoom(sender);
  await enterApp(sender, "transfert");
  const files = large(testInfo);
  await page
    .locator('input[type="file"]')
    .first()
    .setInputFiles(files.map(({ path }) => path));
  await page.getByRole("button", { name: "Get a link" }).click();
  const asking = page.waitForEvent("popup");
  await page.getByRole("button", { name: "Connect Boites" }).click(slow);
  await answer(await asking, "Allow");
  const link = await linkIn(page);

  await test.step("who has the link gets them", async () => {
    const context = await ownBrowser(browser);
    const other = await context.newPage();
    await other.goto(link, { waitUntil: "networkidle" });
    await expect(
      other.getByRole("button", { name: /^Download all/ }),
    ).toBeDisabled();
    for (const [at, { name, path }] of files.entries()) {
      const saving = other.waitForEvent("download");
      await other.evaluate(
        (address) => {
          window.location.href = address;
        },
        `/api${new URL(link).pathname}/${String(at)}`,
      );
      const saved = await saving;
      expect(saved.suggestedFilename()).toBe(name);
      expect(statSync(await saved.path()).size).toBe(statSync(path).size);
    }
    await context.close();
  });

  await test.step("their own files in Boites are as before", async () => {
    await page.goto(developmentSite("boites"));
    await expect(page.getByText(/MB of/).first()).toBeVisible(slow);
    await expect(page.getByText(/^Transfert [a-z0-9]{20}$/)).toHaveCount(0);
  });
});
