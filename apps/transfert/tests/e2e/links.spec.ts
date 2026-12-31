import type { Browser, Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import { expectFitForPhone, phone } from "@shikanime-studio/config/phone-page";
import { unzipped } from "@shikanime-studio/std/unzipped";
import * as fc from "fast-check";
import { signIn } from "../testings/people";
import {
  choose,
  chooseEnd,
  field,
  getLink,
  openSending,
  ready,
  say,
  sendAsSomeoneNew,
  smallFiles,
  words,
} from "../testings/sending";

/** What a sender says of a link, and what that does for who opens it. */

test.use(phone());

const lifetimes = fc.constantFrom(1, 3, 7, 30);
const inDays = (days: number) =>
  days === 1 ? "1 day" : `${String(days)} days`;
const dayIn = (days: number) =>
  new Intl.DateTimeFormat("en-GB", { dateStyle: "medium" }).format(
    Date.now() + days * 24 * 60 * 60 * 1000,
  );
const passwords = fc
  .uniqueArray(
    fc.string({ minLength: 6, maxLength: 20, unit: "grapheme-ascii" }),
    {
      minLength: 2,
      maxLength: 2,
    },
  )
  .filter((both) => both.every((one) => one.trim() === one));

const title = (page: Page) => page.getByRole("heading", { level: 1 });
const passwordField = (page: Page, name = "Password") =>
  page.getByLabel(name, { exact: true });

/** Someone else, on a phone too, who only has the link. */
const receiver = async (browser: Browser) =>
  (await browser.newContext(phone())).newPage();

async function unlock(page: Page, password: string) {
  await passwordField(page).fill(password);
  await page.getByRole("button", { name: "Open", exact: true }).click();
}

test("who opens a link reads its name, its message and its last day", async ({
  browser,
  page,
}) => {
  const said = await generated(
    "What is said",
    fc.record({
      title: words,
      message: fc.tuple(words, words).map((lines) => lines.join("\n")),
      days: lifetimes,
    }),
  );
  const files = await generated("The files", smallFiles(2, 4));
  const link = await sendAsSomeoneNew(page, files, {
    title: said.title,
    message: said.message,
    lasts: inDays(said.days),
  });

  const other = await receiver(browser);
  await other.goto(link);
  await expect(title(other)).toHaveText(said.title);
  await expect(other.getByText(said.message)).toBeVisible();
  await expect(other.getByText(`until ${dayIn(said.days)}`)).toBeVisible();
  await expectFitForPhone(other);
  // What is saved is called the same.
  const saving = other.waitForEvent("download");
  await other.getByRole("link", { name: /^Download all/ }).click();
  const saved = await saving;
  expect(saved.suggestedFilename()).toBe(`${said.title}.zip`);
  expect([...unzipped(readFileSync(await saved.path())).keys()].sort()).toEqual(
    files.map(({ name }) => name).sort(),
  );
});

test("a link with a password gives nothing without it", async ({
  browser,
  page,
}) => {
  const [password, wrong] = await generated("The passwords", passwords);
  const files = await generated("The files", smallFiles(2, 3));
  const link = await sendAsSomeoneNew(page, files, { password: password! });
  await expect(page.getByText(/needs the password too/)).toBeVisible();

  const other = await receiver(browser);
  const addresses = [`/api${link}`, `/api${link}/0`, `/api${link}/0?preview`];
  const answers = () =>
    Promise.all(
      addresses.map(async (address) =>
        (await other.request.get(address)).status(),
      ),
    );
  await other.goto(link);
  await expect(title(other)).toHaveText("Password needed");
  for (const { name } of files) {
    await expect(other.getByText(name)).toHaveCount(0);
  }
  await expectFitForPhone(other);
  expect(await answers()).toEqual([403, 403, 403]);

  await unlock(other, wrong!);
  await expect(
    other.getByRole("alert").getByText("This is not the password."),
  ).toBeVisible();
  expect(await answers()).toEqual([403, 403, 403]);

  await unlock(other, password!);
  await expect(title(other)).toHaveText(`${String(files.length)} files ready`);
  expect(await answers()).toEqual([200, 200, 200]);
  // It is not asked again on this device, but on any other.
  await other.reload();
  await expect(title(other)).toHaveText(/files ready$/);
  const third = await receiver(browser);
  await third.goto(link);
  await expect(title(third)).toHaveText("Password needed");
  // Who sent them needs none.
  await page.goto(link);
  await expect(title(page)).toHaveText(/files ready$/);
});

test("a password that is too short is said before anything is sent", async ({
  page,
}) => {
  const short = await generated(
    "The password",
    fc.stringMatching(/^[a-z0-9]{1,5}$/),
  );
  await signIn(page);
  await openSending(page);
  await choose(page, await generated("The files", smallFiles(1, 2)));
  await say(page, { password: short });
  await expect(
    page.getByRole("alert").getByText("Use at least 6 characters."),
  ).toBeVisible();
  await expect(getLink(page)).toBeDisabled();
  await passwordField(page).fill("");
  await expect(getLink(page)).toBeEnabled();
});

test("a link that was sent can be changed, and stays the same link", async ({
  browser,
  page,
}) => {
  const [before, after, message] = await generated(
    "What is said",
    fc.tuple(words, words, words),
  );
  const days = await generated("How long", lifetimes);
  const [password] = await generated("The password", passwords);
  const files = await generated("The files", smallFiles(2, 3));
  const link = await sendAsSomeoneNew(page, files, { title: before });
  const other = await receiver(browser);

  await page.goto("/", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: `Change ${before}` }).click();
  const dialog = page.getByRole("dialog", { name: "Change link" });
  await expect(field(page, "Name")).toHaveValue(before);
  await expectFitForPhone(page);
  await say(page, { title: after, message, password: password! });
  await chooseEnd(page, "The link ends", `${inDays(days)} from today`);
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByText(`Ends ${dayIn(days)} · Password`)).toBeVisible();

  await other.goto(link);
  await unlock(other, password!);
  await expect(title(other)).toHaveText(after);
  await expect(other.getByText(message, { exact: true })).toBeVisible();

  // And back: without a password, it opens for anyone again.
  await page.getByRole("button", { name: `Change ${after}` }).click();
  await dialog.getByRole("checkbox", { name: "Remove the password" }).click();
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toHaveCount(0);
  const third = await receiver(browser);
  await third.goto(link);
  await expect(title(third)).toHaveText(after);
});

test("files are added and left out before they are sent", async ({
  browser,
  page,
}) => {
  const files = await generated("The files", smallFiles(3, 5));
  const [first, ...others] = files;
  await signIn(page);
  await openSending(page);
  await choose(page, [first!]);
  await expect(page.getByText(/^1 file · /)).toBeVisible();
  await choose(page, others);
  await expect(
    page.getByText(new RegExp(`^${String(files.length)} files · `)),
  ).toBeVisible();
  await expectFitForPhone(page);
  await page.getByRole("button", { name: `Leave out ${first!.name}` }).click();
  await getLink(page).click();
  await expect(ready(page)).toBeVisible();

  const link = await page.getByText(/\/t\/[a-z0-9]+$/).textContent();
  const other = await receiver(browser);
  await other.goto(link ?? "");
  const kept = other.getByRole("list", { name: "Files" });
  await expect(kept.getByRole("listitem")).toHaveCount(others.length);
  await expect(kept.getByText(first!.name)).toHaveCount(0);
});

test("files that are dropped on the page wait to be sent", async ({ page }) => {
  const [first, second] = await generated("The files", smallFiles(2, 2));
  await signIn(page);
  await openSending(page);
  const drop = async (name: string) => {
    const data = await page.evaluateHandle((name) => {
      const transfer = new DataTransfer();
      transfer.items.add(new File([name], name, { type: "text/plain" }));
      return transfer;
    }, name);
    // Anywhere on the page: the browser would open them otherwise.
    await page
      .locator("body")
      .dispatchEvent("dragover", { dataTransfer: data });
    await page.locator("body").dispatchEvent("drop", { dataTransfer: data });
  };
  await drop(first!.name);
  await expect(page.getByText(/^1 file · /)).toBeVisible();
  await drop(second!.name);
  await expect(page.getByText(/^2 files · /)).toBeVisible();
  await getLink(page).click();
  await expect(ready(page)).toBeVisible();
});
