import type { BrowserContext, Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import { expectFitForPhone, phone } from "@shikanime-studio/config/phone-page";
import { developmentSite } from "@shikanime-studio/design/ports";
import { transferUrl } from "@shikanime-studio/transfert-sdk/transfer";
import * as fc from "fast-check";
import { bitmapFile } from "../testings/chart";
import { enter, openFolder } from "../testings/folder";
import { FakeTransfert, linkButton, linkWindow } from "../testings/transfert";

/** Sending photos to anyone with a link, without leaving Fade. */

const word = fc.stringMatching(/^[a-z][a-z0-9]{3,8}$/);
// The first by its name is the one that opens.
const names = fc
  .uniqueArray(word, { minLength: 3, maxLength: 3 })
  .map((words) => words.sort());

const press = (page: Page, name: string) =>
  linkWindow(page).getByRole("button", { name, exact: true }).click();
const field = (page: Page, name: string) =>
  linkWindow(page).getByRole("textbox", { name, exact: true });
const ready = (page: Page) =>
  linkWindow(page).getByRole("heading", { name: "Link ready" });

/** Three small photos in Fade, and someone who can send. */
async function begin(page: Page, context: BrowserContext) {
  const three = await generated("The photos", names);
  const transfert = new FakeTransfert();
  await transfert.serve(context);
  await openFolder(
    page,
    three.map((name) => bitmapFile(`${name}.bmp`, 60, 40, () => [90, 90, 90])),
  );
  return { three, transfert };
}

test("all chosen photos get a link, and Fade stays where it is", async ({
  page,
  context,
}) => {
  test.slow();
  const { three, transfert } = await begin(page, context);
  const title = await generated(
    "The name",
    fc.stringMatching(/^[A-Z][a-z]{5}$/),
  );
  const message = await generated("The message", word);
  await enter(page, "Library");
  await page.keyboard.press("Control+a");
  await enter(page, "Export");
  const before = page.url();
  await linkButton(page).click();
  await field(page, "Name").fill(title);
  await field(page, "Message").fill(message);
  await press(page, "Get a link");
  await expect(ready(page)).toBeVisible({ timeout: 60_000 });
  const [[id, link] = []] = [...transfert.links];
  expect(transfert.links.size).toBe(1);
  await expect(linkWindow(page).locator("code")).toHaveText(
    transferUrl(developmentSite("transfert"), id!),
  );
  expect(link).toMatchObject({ title, details: { message, password: null } });
  expect(link!.files.map(({ name }) => name).sort()).toEqual(
    three.map((name) => `${name}.jpg`),
  );
  const files = [...transfert.uploads.of(id!).values()];
  expect(files).toHaveLength(3);
  for (const bytes of files)
    expect([...bytes.subarray(0, 2)]).toEqual([0xff, 0xd8]);
  expect(transfert.emailed).toEqual([]);
  await press(page, "Done");
  await expect(linkWindow(page)).toBeHidden();
  expect(page.url()).toBe(before);
  expect(context.pages()).toHaveLength(1);
  // It is theirs now, and closing the window takes nothing back.
  expect(transfert.links.size).toBe(1);
});

test("the link is emailed, and those who got nothing are tried again", async ({
  page,
  context,
}) => {
  const { transfert } = await begin(page, context);
  const address = `${await generated("The address", word)}@example.com`;
  transfert.outcome = "unavailable";
  await enter(page, "Export");
  await linkButton(page).click();
  await linkWindow(page).getByLabel("Email address").fill(address);
  await press(page, "Send");
  await expect(ready(page)).toBeVisible({ timeout: 60_000 });
  const emails = linkWindow(page).getByRole("list", { name: "Sent to" });
  await expect(emails).toContainText("did not answer");
  transfert.outcome = "sent";
  await press(page, "Try again");
  await expect(emails).toContainText("Sent.");
  expect(transfert.emailed).toEqual([address, address]);
});

for (const [state, words] of [
  ["full", "Your links hold as much as they can"],
  ["away", "Transfert does not answer now"],
] as const) {
  test(`who can't send learns that Transfert is ${state}, and tries again`, async ({
    page,
    context,
  }) => {
    test.slow();
    const { transfert } = await begin(page, context);
    transfert.state = state;
    await enter(page, "Export");
    await linkButton(page).click();
    await press(page, "Get a link");
    await expect(linkWindow(page).getByRole("alert")).toContainText(words, {
      timeout: 45_000,
    });
    transfert.state = "here";
    await press(page, "Get a link");
    await expect(ready(page)).toBeVisible({ timeout: 60_000 });
  });
}

test("trying again goes on, and has what is written by then", async ({
  page,
  context,
}) => {
  test.slow();
  const { transfert } = await begin(page, context);
  transfert.uploads.losing = 2;
  await enter(page, "Export");
  await linkButton(page).click();
  const alert = linkWindow(page).getByRole("alert");
  await press(page, "Get a link");
  await expect(alert).toContainText("did not get through", { timeout: 45_000 });
  const [first] = transfert.links.keys();
  await press(page, "Get a link");
  await expect.poll(() => transfert.uploads.losing).toBe(0);
  await expect(alert).toContainText("did not get through");
  expect([...transfert.links.keys()]).toEqual([first]);
  const password = await generated(
    "The password",
    fc.stringMatching(/^\w{8}$/),
  );
  await field(page, "Password").fill(password);
  await press(page, "Get a link");
  await expect(ready(page)).toBeVisible({ timeout: 45_000 });
  await expect(
    linkWindow(page).getByText("needs the password too"),
  ).toBeVisible();
  // The one without a password is gone.
  await expect.poll(() => transfert.links.has(first!)).toBe(false);
  const [link] = transfert.links.values();
  expect(link!.details!.password).toBe(password);
});

test("closing the window before the end leaves no link", async ({
  page,
  context,
}) => {
  const { transfert } = await begin(page, context);
  transfert.uploads.isSlow = true;
  await enter(page, "Export");
  await linkButton(page).click();
  await press(page, "Get a link");
  await expect.poll(() => transfert.links.size, { timeout: 45_000 }).toBe(1);
  await press(page, "Stop");
  await expect(field(page, "Name")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(linkWindow(page)).toBeHidden();
  await expect.poll(() => transfert.links.size).toBe(0);
});

test("the permission is given in a window, and the photos stay open", async ({
  page,
  context,
}) => {
  const { transfert } = await begin(page, context);
  transfert.isAllowed = false;
  await enter(page, "Export");
  await linkButton(page).click();
  await expect(
    linkWindow(page).getByText("Fade needs your permission"),
  ).toBeVisible();
  const asking = page.waitForEvent("popup");
  await press(page, "Connect Transfert");
  const asked = await asking;
  await expect.poll(() => asked.isClosed(), { timeout: 30_000 }).toBe(true);
  await expect(field(page, "Name")).toBeVisible({ timeout: 30_000 });
});

test.describe("on the narrowest phone", () => {
  test.use(phone(320));
  test("the window fits, and the photo goes", async ({ page, context }) => {
    await begin(page, context);
    await page.getByRole("link", { name: "Export", exact: true }).click();
    await linkButton(page).click();
    await expect(field(page, "Name")).toBeVisible();
    await expectFitForPhone(page);
    await press(page, "Get a link");
    await expect(ready(page)).toBeVisible({ timeout: 60_000 });
    await expectFitForPhone(page);
  });
});
