import type { Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import { expectFitForPhone, phone } from "@shikanime-studio/config/phone-page";
import { signIn } from "../testings/people";
import {
  choose,
  chooseEnd,
  field,
  getLink,
  openSending,
  ready,
  smallFiles,
  words,
} from "../testings/sending";

/** Asking others for files: they need the link, and no account. */

test.use(phone());

/** The sender of `signIn`. */
const asker = "Someone";

/** Makes a request as someone new, and gives the path of its link. */
async function askForFiles(page: Page, title: string, message = "") {
  await signIn(page);
  await openSending(page);
  await page.getByRole("button", { name: "Request files" }).click();
  await field(page, "What for").fill(title);
  await field(page, "Message").fill(message);
  await chooseEnd(page, "They can send files for", "3 days");
  await expectFitForPhone(page);
  await getLink(page).click();
  await expect(ready(page)).toBeVisible();
  const link = await page.getByText(/\/r\/[a-z0-9]{20}$/).textContent();
  await page.getByRole("button", { name: "Done" }).click();
  return new URL(link ?? "").pathname;
}

const sendTo = (page: Page) =>
  page.getByRole("button", { name: `Send to ${asker}` });

test("someone without an account sends files, and only who asked opens them", async ({
  page,
  browser,
}) => {
  const [title, message] = [
    await generated("What for", words),
    await generated("The message", words),
  ];
  const files = await generated("The files", smallFiles(1, 3));
  const from = await generated("Who sends", words);
  const answer = await generated("What they say", words);
  const path = await askForFiles(page, title, message);
  const request = page.getByRole("button", {
    name: `Copy the request ${title}`,
  });
  await expect(request).toBeVisible();
  await expect(page.getByText("Nothing yet")).toBeVisible();

  const stranger = await browser.newPage();
  await stranger.goto(path, { waitUntil: "networkidle" });
  await expect(stranger.getByRole("heading", { name: title })).toBeVisible();
  await expect(stranger.getByText(message, { exact: true })).toBeVisible();
  await expect(
    stranger.getByText(`${asker} would like files from you`),
  ).toBeVisible();
  await choose(stranger, files);
  await expect(sendTo(stranger)).toBeDisabled();
  await field(stranger, "Your name").fill(from);
  await field(stranger, "Message").fill(answer);
  await expectFitForPhone(stranger);
  await sendTo(stranger).click();
  await expect(stranger.getByText(`${asker} has your files`)).toBeVisible();
  await expectFitForPhone(stranger);

  await page.reload({ waitUntil: "networkidle" });
  await expect(page.getByText("Answered once")).toBeVisible();
  await expect(page.getByText(new RegExp(`^From ${from} · `))).toBeVisible();
  await expectFitForPhone(page);
  await page.getByRole("link", { name: title }).click();
  await expect(page.getByText(answer, { exact: true })).toBeVisible();
  const [first] = files;
  if (files.length === 1) {
    const saving = page.waitForEvent("download");
    await page.getByRole("link", { name: "Download", exact: true }).click();
    const saved = await saving;
    expect(readFileSync(await saved.path())).toEqual(first!.buffer);
  }
  // Whoever sent them knows no way to pass them on.
  const { pathname } = new URL(page.url());
  await stranger.goto(pathname, { waitUntil: "networkidle" });
  await expect(
    stranger.getByText("These files are for someone else"),
  ).toBeVisible();
  const file = await stranger.request.get(`/api${pathname}/0`);
  expect(file.status()).toBe(403);
  await stranger.close();
});

test("files that did not get through stay, and trying again goes on", async ({
  page,
}) => {
  const path = await askForFiles(page, await generated("What for", words));
  await page.goto(path, { waitUntil: "networkidle" });
  const files = await generated("The files", smallFiles(2, 3));
  await choose(page, files);
  const from = await generated("Who sends", words);
  await field(page, "Your name").fill(from);
  const puts: string[] = [];
  let isLost = true;
  await page.route("**/api/sending/transfers/*/*", (route) => {
    const at = new URL(route.request().url()).pathname;
    if (isLost && at.endsWith("/1")) return route.fulfill({ status: 422 });
    puts.push(at);
    return route.continue();
  });
  await sendTo(page).click();
  await expect(page.getByRole("alert")).toContainText(
    `${files[1]!.name} did not get through`,
  );
  await expect(field(page, "Your name")).toHaveValue(from);

  isLost = false;
  await sendTo(page).click();
  await expect(page.getByText(`${asker} has your files`)).toBeVisible();
  // Each went once, to the same place.
  expect(puts.map((at) => at.slice(-1))).toEqual(
    files.map((_, at) => String(at)),
  );
  expect(new Set(puts.map((at) => at.slice(0, -2))).size).toBe(1);
});

test("a request that is closed says so, before and in the middle", async ({
  page,
  browser,
}) => {
  const title = await generated("What for", words);
  const path = await askForFiles(page, title);
  const stranger = await browser.newPage();
  await stranger.goto(path, { waitUntil: "networkidle" });
  await choose(stranger, await generated("The files", smallFiles(1, 1)));
  await field(stranger, "Your name").fill("Ana");
  await page
    .getByRole("button", { name: `Close the request ${title}` })
    .click();
  await expect(page.getByText("Your requests")).toHaveCount(0);

  await sendTo(stranger).click();
  await expect(stranger.getByRole("alert")).toContainText(
    "This request was closed just now",
  );
  const late = await browser.newPage();
  await late.goto(path, { waitUntil: "networkidle" });
  await expect(late.getByText("This request is closed")).toBeVisible();
  await expectFitForPhone(late);
  await Promise.all([late.close(), stranger.close()]);
});

test("without a connection a request says why it was not made", async ({
  page,
}) => {
  await signIn(page);
  await openSending(page);
  await page.route("**/rpc/requests/", (route) => route.abort());
  await page.getByRole("button", { name: "Request files" }).click();
  const title = await generated("What for", words);
  await field(page, "What for").fill(title);
  await getLink(page).click();
  await expect(page.getByRole("alert")).toContainText("Check your connection");
  await expect(field(page, "What for")).toHaveValue(title);
});
