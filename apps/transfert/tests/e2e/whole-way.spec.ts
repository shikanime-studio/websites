import type { Browser, Page } from "@playwright/test";
import { Buffer } from "node:buffer";
import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import * as fc from "fast-check";
import { unzipSync } from "fflate";
import { expireTransfer, signIn } from "./people";

/** Files from one person to another, with nothing made up in between. */

const names = fc
  .tuple(
    fc.stringMatching(/^[a-zéàü][a-z0-9éàü]{0,10}(?: [a-z0-9]{1,8})?$/),
    fc.constantFrom("txt", "bin", "RAF"),
  )
  .map((parts) => parts.join("."));
const files = fc
  .array(
    fc.record({
      name: names,
      bytes: fc.uint8Array({ minLength: 1, maxLength: 2000 }),
    }),
    { minLength: 1, maxLength: 4 },
  )
  // Two folders can have a file of the same name.
  .map(([first, ...others]) => [
    first!,
    ...others,
    { name: first!.name, bytes: Uint8Array.of(...first!.bytes, 1) },
  ]);
type Files = typeof files extends fc.Arbitrary<infer Value> ? Value : never;

const received = (page: Page) => page.getByRole("heading", { level: 1 });
const sent = (page: Page, { name }: Files[number]) =>
  page.getByText(name, { exact: true }).last();

/** Sends the files as someone new would, and gives the link to hand over. */
async function send(page: Page, chosen: Files): Promise<string> {
  await signIn(page);
  await expect(async () => {
    await page.goto("/");
    await expect(
      page.getByRole("button", { name: "Choose files" }),
    ).toBeVisible({ timeout: 10_000 });
  }).toPass({ timeout: 60_000 });
  await page.locator('input[type="file"]').setInputFiles(
    chosen.map(({ name, bytes }) => ({
      name,
      mimeType: "application/octet-stream",
      buffer: Buffer.from(bytes),
    })),
  );
  await expect(page.getByText("Link ready")).toBeVisible();
  const link = await page.getByText(/\/t\/[a-z0-9]+$/).textContent();
  return new URL(link ?? "").pathname;
}

/** Someone else, who only has the link. */
const receiver = async (browser: Browser) =>
  (await browser.newContext()).newPage();

test("who has the link gets every file, and the sender sees it", async ({
  browser,
  page,
}) => {
  const chosen = await generated("The files", files);
  const link = await send(page, chosen);

  const other = await receiver(browser);
  await other.goto(link);
  await expect(received(other)).toHaveText(
    `${String(chosen.length)} files ready`,
  );
  const saving = other.waitForEvent("download");
  await other.getByRole("link", { name: /^Download all/ }).click();
  const zip = unzipSync(readFileSync(await (await saving).path()));
  const inOrder = (all: Uint8Array[]) =>
    all.map((bytes) => Buffer.from(bytes).toString("hex")).sort();
  expect(inOrder(Object.values(zip))).toEqual(
    inOrder(chosen.map(({ bytes }) => bytes)),
  );
  for (const { name } of chosen) expect(Object.keys(zip)).toContain(name);

  // It is news the first time, and a number from then on.
  await page.goto("/");
  await expect(sent(page, chosen[0]!)).toBeVisible();
  await expect(page.getByText("+1 new")).toBeVisible();
  await page.reload();
  await expect(page.getByText("1 download", { exact: true })).toBeVisible();
});

test("a link that was revoked gives nothing any more", async ({
  browser,
  page,
}) => {
  const chosen = await generated("The files", files);
  const link = await send(page, chosen);
  const other = await receiver(browser);
  await other.goto(link);
  await expect(received(other)).toHaveText(/files ready$/);

  await page.goto("/");
  const revoke = page.getByRole("button", { name: /^Revoke / });
  await revoke.click();
  await expect(revoke).toHaveCount(0);

  await other.reload();
  await expect(received(other)).toHaveText("Link expired");
  for (const path of [
    `/api${link}`,
    `/api${link}/0`,
    `/api${link}/0?preview`,
  ]) {
    expect((await other.request.get(path)).status()).toBe(404);
  }
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Choose files" }),
  ).toBeVisible();
  await expect(revoke).toHaveCount(0);
});

test("a link gives nothing once its week is over", async ({
  browser,
  page,
}) => {
  const link = await send(page, await generated("The files", files));
  expireTransfer(link.split("/").at(-1)!);
  const other = await receiver(browser);
  await other.goto(link);
  await expect(received(other)).toHaveText("Link expired");
  expect((await other.request.get(`/api${link}`)).status()).toBe(404);
});
