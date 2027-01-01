import type { Browser, Page } from "@playwright/test";
import { Buffer } from "node:buffer";
import { expect, test } from "@playwright/test";
import { whenAlive } from "@shikanime-studio/config/when-alive";
import { developmentSite } from "@shikanime-studio/design/ports";
import * as fc from "fast-check";
import { makeQuickly } from "../testings/people";
import { allow, allowInWindow, studioPerson } from "../testings/studio-people";

/**
 * One bell for every app: what Sorties and Transfert tell is kept by Accounts,
 * and shown in both. All three are the real apps, run here.
 */

const accounts = developmentSite("accounts");
const sorties = developmentSite("sorties");
const transfert = developmentSite("transfert");

const phone = { viewport: { width: 320, height: 640 }, hasTouch: true };

const word = fc.stringMatching(/^[A-Z][a-z]{5,9}$/);
/** Names that no one chose, so that none is special. */
const [names = []] = await fc.sample(
  fc.uniqueArray(word, { minLength: 5, maxLength: 5 }),
  { numRuns: 1 },
);
const [title = "", hostName = "", friendName = "", otherName = "", stem = ""] =
  names;
const file = {
  name: `${stem}.txt`,
  mimeType: "text/plain",
  buffer: Buffer.from(stem),
};

const bell = (page: Page) =>
  page.getByRole("banner").getByRole("button", { name: /^Notifications/ });
const list = (page: Page) =>
  page.getByRole("dialog", { name: "Notifications" });

const files = (page: Page) => page.getByRole("region", { name: "Files" });

/** Comes back to the page until the bell says how much is new. */
async function rings(page: Page, count: number) {
  const name = count > 0 ? `Notifications: ${String(count)}` : "Notifications";
  await expect(async () => {
    await page.reload();
    await expect(bell(page)).toHaveAccessibleName(name, { timeout: 5000 });
  }).toPass({ timeout: 60_000 });
}

/** Nothing sticks out of the side of a phone. */
async function fits(page: Page) {
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(page.viewportSize()?.width ?? 0);
}

async function join(page: Page, link: string) {
  await page.goto(link);
  await whenAlive(page);
  await page.getByRole("button", { name: "Join" }).click();
  await expect(page.getByText("You are coming.")).toBeVisible();
}

/** Someone who goes out, and a friend who came along. */
async function outing(browser: Browser) {
  const host = await studioPerson(browser, hostName, phone);
  const friend = await studioPerson(browser, friendName, phone);
  await makeQuickly(host.page, title);
  await join(friend.page, host.page.url());
  return { host: host.page, friend: friend.page };
}

/** The first time, Transfert has to be allowed. */
async function send(page: Page, isFirst: boolean) {
  await expect(files(page)).toBeVisible();
  if (isFirst) {
    await allowInWindow(
      files(page).getByRole("button", { name: "Allow sending with Transfert" }),
    );
    await expect(files(page)).toBeVisible();
  }
  const removing = files(page).getByRole("button", { name: "Remove" });
  const before = await removing.count();
  await files(page).locator("input[type=file]").setInputFiles(file);
  await expect(removing).toHaveCount(before + 1, { timeout: 30_000 });
}

/** Signs in to Transfert with the account that is already there. */
async function openTransfert(page: Page, name: string) {
  await page.goto(transfert);
  await whenAlive(page);
  await page.getByRole("main").getByRole("button", { name: "Sign in" }).click();
  await allow(page);
  await expect(
    page.getByRole("banner").getByRole("button", { name }),
  ).toBeVisible();
}

test("news of one app rings in the others, until it is read", async ({
  browser,
}) => {
  test.setTimeout(180_000);
  const { host, friend } = await outing(browser);
  await expect(bell(host)).toHaveAccessibleName("Notifications");
  await whenAlive(host);
  await bell(host).click();
  await expect(list(host).getByText("Nothing new")).toBeVisible();
  await fits(host);

  await send(friend, true);
  await rings(host, 1);
  // Who sent them has nothing to be told.
  await rings(friend, 0);

  // The same in Transfert, which leads back to the sortie.
  await openTransfert(host, hostName);
  await rings(host, 1);
  await whenAlive(host);
  await bell(host).click();
  const item = list(host).getByRole("link", { name: /Files ready/ });
  await expect(item).toContainText(title);
  await fits(host);
  await item.click();
  await expect(host).toHaveURL(new RegExp(`^${sorties}/`));
  await expect(host.getByRole("heading", { level: 1 })).toHaveText(title);
  await expect(bell(host)).toHaveAccessibleName("Notifications");

  // The host downloads them, which Transfert tells the friend, in Sorties too.
  await files(host).getByRole("button", { name: "See files" }).click();
  const download = host.waitForEvent("download");
  await files(host).getByRole("link", { name: "Save" }).click();
  await (await download).path();
  await rings(friend, 1);
  await whenAlive(friend);
  await bell(friend).click();
  await expect(
    list(friend).getByRole("link", { name: new RegExp(title) }),
  ).toHaveAttribute("href", `${transfert}/`);
  await list(friend).getByRole("button", { name: "Mark all read" }).click();
  await expect(bell(friend)).toHaveAccessibleName("Notifications");
  await rings(friend, 0);
});

test("an app that is turned off in one place is quiet in all", async ({
  browser,
}) => {
  test.setTimeout(180_000);
  const { host, friend } = await outing(browser);
  const other = await studioPerson(browser, otherName, phone);
  await join(other.page, host.url());
  const choice = (page: Page) => page.getByRole("switch", { name: "Sorties" });
  await host.goto("/settings?section=notifications");
  await whenAlive(host);
  await expect(choice(host)).toBeChecked();
  await choice(host).click();
  await expect(choice(host)).not.toBeChecked();
  // It moves at once. To leave before Accounts knows would only send it later.
  await expect(choice(host)).not.toHaveAttribute("aria-busy");
  await fits(host);

  await host.goto(`${accounts}/preferences?section=notifications`);
  // It is off too while it is grey, before the answer is there.
  await expect(choice(host)).toBeEnabled();
  await expect(choice(host)).not.toBeChecked();
  await send(friend, true);
  // They are told together, so the host would have been by then.
  await rings(other.page, 1);
  await rings(host, 0);

  await whenAlive(host);
  await choice(host).click();
  await expect(choice(host)).toBeChecked();
  await send(friend, false);
  await rings(host, 1);
});

test("the switches are greyed for who is not signed in, and say why", async ({
  page,
}) => {
  for (const settings of [
    `${sorties}/settings?section=notifications`,
    `${transfert}/settings?section=notifications`,
    `${accounts}/preferences?section=notifications`,
  ]) {
    await page.goto(settings);
    await whenAlive(page);
    const choice = page.getByRole("switch", { name: "Sorties" });
    await expect(choice).toBeDisabled();
    // The reason is there once the page knows that nobody is signed in.
    await expect(async () => {
      await choice.blur();
      await choice.focus();
      await expect(
        page.getByRole("tooltip").getByText("Sign in to choose this."),
      ).toBeVisible({ timeout: 1000 });
    }).toPass({ timeout: 20_000 });
    await bell(page).click();
    await expect(list(page)).toContainText(
      "Sign in to see the news of every app",
    );
  }
});

/** The page learns who is signed in only once this is called. */
async function holdSession(page: Page) {
  let letGo = () => {};
  const held = new Promise<void>((resolve) => {
    letGo = resolve;
  });
  await page.route("**/api/auth/get-session*", async (route) => {
    await held;
    await route.continue();
  });
  return letGo;
}

test("the news stay open while the page learns who is signed in", async ({
  browser,
}) => {
  const { page } = await studioPerson(browser, hostName, phone);
  const letGo = await holdSession(page);
  await page.reload();
  await whenAlive(page);
  await bell(page).click();
  await expect(list(page)).toBeVisible();
  letGo();
  await expect(page.getByRole("button", { name: hostName })).toBeVisible();
  await expect(list(page)).toBeVisible();
});

test("who left Accounts is told how to see their news again", async ({
  browser,
}) => {
  test.setTimeout(120_000);
  const { page } = await studioPerson(browser, hostName, phone);
  const answer = await page.request.post(`${accounts}/api/auth/sign-out`, {
    headers: { origin: accounts },
    data: {},
  });
  expect(answer.ok()).toBe(true);
  await page.reload();
  await whenAlive(page);
  await bell(page).click();
  await list(page).getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(new RegExp(`^${accounts}/login`));
});

test("what is read without a connection is read everywhere later", async ({
  browser,
}) => {
  test.setTimeout(180_000);
  const { host, friend } = await outing(browser);
  await send(friend, true);
  await rings(host, 1);
  await whenAlive(host);

  await host.context().setOffline(true);
  await bell(host).click();
  await expect(list(host).getByText(title)).toBeVisible();
  await list(host).getByRole("button", { name: "Mark all read" }).click();
  await expect(bell(host)).toHaveAccessibleName("Notifications");

  await host.context().setOffline(false);
  // Accounts shows only what it knows itself.
  await expect(async () => {
    const other = await host.context().newPage();
    await other.goto(`${accounts}/preferences?section=notifications`);
    await expect(bell(other)).toHaveAccessibleName("Notifications", {
      timeout: 5000,
    });
    await other.close();
  }).toPass({ timeout: 60_000 });
});
