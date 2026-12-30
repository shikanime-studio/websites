import type { Page } from "@playwright/test";
import type { Person } from "./people";
import { Buffer } from "node:buffer";
import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { developmentSite } from "@shikanime-studio/design/ports";
import * as fc from "fast-check";
import { letItPass, makeQuickly, openMore, whenAlive } from "./people";
import { allow, expireTokens, studioPerson } from "./studio-people";

/**
 * The files of a sortie, from Sorties to Transfert, with the permission that
 * Accounts asks for. All three are the real apps, run here.
 */

const accounts = developmentSite("accounts");
const transfert = developmentSite("transfert");

/** Names and contents that no one chose, so that none is special. */
const [names = []] = await fc.sample(
  fc.uniqueArray(fc.stringMatching(/^[A-Z][a-z]{5,9}$/), {
    minLength: 6,
    maxLength: 6,
  }),
  { numRuns: 1 },
);
const [title = "", photographerName = "", guestName = "", ...stems] = names;
const files = stems.map((stem) => ({
  name: `${stem}.RAF`,
  mimeType: "",
  buffer: randomBytes(2000 + Math.floor(Math.random() * 100_000)),
}));

const phone = { viewport: { width: 390, height: 844 }, hasTouch: true };

const panel = (page: Page) => page.getByRole("region", { name: "Files" });
const sent = (page: Page) =>
  panel(page).getByText(`${String(files.length)} files ·`);

/** Nothing sticks out of the side of a phone. */
async function fits(page: Page) {
  const overflow = await page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
}

/** Plans a sortie, and returns the link to send around. */
async function plan(
  { page }: Person,
  kind: "Shoot" | "Outing",
): Promise<string> {
  await makeQuickly(page, title, kind);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
  return page.url();
}

async function connect(page: Page) {
  // Before the day, and with nothing sent, they are kept aside.
  if (!(await sent(page).isVisible())) await openMore(page);
  await panel(page)
    .getByRole("button", { name: "Allow sending with Transfert" })
    .click();
  await expect(
    page.getByText("Send files with Transfert in your name"),
  ).toBeVisible({ timeout: 30_000 });
  await allow(page);
}

/**
 * Sends the files, until the last one is there. They are listed from the start,
 * and leaving the page before the end would leave them unfinished.
 */
async function send(page: Page) {
  const arrived = panel(page).getByText(/^From .+, until /);
  const field = panel(page).locator("input[type=file]");
  // It comes with the list, so what was sent before is counted.
  await field.waitFor({ state: "attached" });
  const before = await arrived.count();
  await field.setInputFiles(files);
  await expect(arrived).toHaveCount(before + 1, { timeout: 30_000 });
}

test("a photographer sends the files of a shoot to the people on it", async ({
  browser,
}) => {
  test.setTimeout(180_000);
  const photographer = await studioPerson(browser, photographerName, phone);
  const guest = await studioPerson(browser, guestName, phone);
  const link = await plan(photographer, "Shoot");

  // Allowing it comes back to the shoot, and is asked once.
  await connect(photographer.page);
  await expect(photographer.page).toHaveURL(`${link}#more`);
  await send(photographer.page);
  await fits(photographer.page);

  // Without a connection they stay listed, and what needs one is greyed.
  await photographer.page.context().setOffline(true);
  await expect(
    panel(photographer.page).getByRole("button", { name: "Remove" }),
  ).toBeDisabled();
  await expect(
    panel(photographer.page).locator("input[type=file]"),
  ).toBeDisabled();
  await expect(sent(photographer.page)).toBeVisible();
  await photographer.page.context().setOffline(false);

  // Someone with the link alone learns nothing of the files.
  await guest.page.goto(link);
  await expect(guest.page.getByRole("button", { name: "Join" })).toBeVisible();
  await expect(panel(guest.page)).toHaveCount(0);

  // Who joins gets them, as they were sent.
  await whenAlive(guest.page);
  await guest.page.getByRole("button", { name: "Join" }).click();
  await expect(sent(guest.page)).toBeVisible();
  await expect(
    panel(guest.page).getByText(`From ${photographerName}`),
  ).toBeVisible();
  await expect(
    panel(guest.page).getByRole("button", { name: "Remove" }),
  ).toHaveCount(0);
  await fits(guest.page);
  const [transfer] = await Promise.all([
    guest.page.waitForEvent("popup"),
    panel(guest.page).getByRole("link", { name: "Open in Transfert" }).click(),
  ]);
  await expect(transfer.getByRole("heading", { name: title })).toBeVisible({
    timeout: 60_000,
  });
  await fits(transfer);
  for (const [at, { buffer }] of files.entries()) {
    const id = new URL(transfer.url()).pathname.replace("/t/", "");
    const answer = await transfer.request.get(
      `${transfert}/api/t/${id}/${String(at)}`,
    );
    expect(Buffer.compare(await answer.body(), buffer)).toBe(0);
  }
  const download = transfer.waitForEvent("download");
  await transfer.getByRole("link", { name: "Download all" }).click();
  const zip = readFileSync(await (await download).path());
  // Kept as they are, so each can be found whole in the zip.
  for (const { name, buffer } of files) {
    expect(zip.includes(name)).toBe(true);
    expect(zip.includes(buffer)).toBe(true);
  }

  // The photographer finds them in Transfert too, with no account to make.
  const own = await photographer.page.context().newPage();
  await own.goto(transfert);
  await whenAlive(own);
  await own.getByRole("main").getByRole("button", { name: "Sign in" }).click();
  await allow(own);
  await expect(own.getByText("Sent with Sorties")).toBeVisible();
  await expect(own.getByRole("main").getByText(title)).toBeVisible();
  await fits(own);

  // Taking them back does it for everyone.
  await panel(photographer.page)
    .getByRole("button", { name: "Remove" })
    .click();
  await expect(sent(photographer.page)).toHaveCount(0);
  await transfer.reload();
  await expect(
    transfer.getByRole("heading", { name: "Link expired" }),
  ).toBeVisible();
});

test("friends share the photos they each took on a day out", async ({
  browser,
}) => {
  test.setTimeout(120_000);
  const host = await studioPerson(browser, photographerName, phone);
  const friend = await studioPerson(browser, guestName, phone);
  const link = await plan(host, "Outing");
  await friend.page.goto(link);
  await whenAlive(friend.page);
  await friend.page.getByRole("button", { name: "Join" }).click();
  await connect(friend.page);
  await expect(friend.page).toHaveURL(`${link}#more`);
  await send(friend.page);

  // The host is told, and gets them, but can't take them back.
  await host.page.goto(link);
  await expect(sent(host.page)).toBeVisible();
  await expect(panel(host.page).getByText(`From ${guestName}`)).toBeVisible();
  await expect(
    panel(host.page).getByRole("button", { name: "Remove" }),
  ).toHaveCount(0);
  await whenAlive(host.page);
  await host.page.getByRole("button", { name: "Notifications" }).click();
  await expect(host.page.getByText("Files ready")).toBeVisible();
});

test("access that is taken back in Accounts has to be allowed again", async ({
  browser,
}) => {
  test.setTimeout(120_000);
  const { page, ...person } = await studioPerson(browser, photographerName);
  const link = await plan({ page, ...person }, "Shoot");
  letItPass(title);
  await page.reload();
  await whenAlive(page);
  await connect(page);
  await send(page);
  // The files are what delivers a shoot, not a button.
  await page.reload();
  await expect(page.getByText("Photos delivered").first()).toBeVisible();

  await page.goto(`${accounts}/settings/security`);
  await whenAlive(page);
  await page
    .getByRole("button", { name: /remove|revoke/i })
    .first()
    .click();
  await expect(page.getByRole("main").getByText("Sorties")).toHaveCount(0);

  // The token of a few minutes is let to run out, as time would do.
  expireTokens();
  await page.goto(link);
  await panel(page).locator("input[type=file]").setInputFiles(files);
  await expect(
    panel(page).getByRole("button", { name: "Allow sending with Transfert" }),
  ).toBeVisible();
  await connect(page);
  await send(page);
});
