import type { Page } from "@playwright/test";
import type { Sending } from "./sending";
import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import { expectFitForPhone, phone } from "@shikanime-studio/config/phone-page";
import * as fc from "fast-check";
import { bitmapFile } from "./chart";
import {
  enter,
  enterDetails,
  openDetails,
  openFolder,
  openOnPhone,
} from "./folder";
import { answerSending, sendCalls } from "./sending";

/** Sending photos to anyone with a link of Transfert, without leaving Fade. */

const word = fc.stringMatching(/^[a-z][a-z0-9]{3,8}$/);
// The first by its name is the one that opens.
const names = fc
  .uniqueArray(word, { minLength: 3, maxLength: 3 })
  .map((words) => words.sort());
const shade = fc.integer({ min: 40, max: 200 });

const sendWindow = (page: Page) =>
  page.getByRole("dialog", { name: "Send with Transfert" });
const button = (page: Page, name: string) =>
  sendWindow(page).getByRole("button", { name, exact: true });

const linkButton = (page: Page) =>
  page.getByRole("button", { name: "Send with a link", exact: true });

/** The one link there is, with its id. */
function onlyLink({ links }: Sending) {
  expect(links.size).toBe(1);
  const [link] = links;
  if (!link) throw new Error("There is no link");
  return link;
}

/** Three small photos. */
async function openThree(page: Page) {
  const three = await generated("The photos", names);
  const light = await generated("Their shade", shade);
  await openFolder(
    page,
    three.map((name) =>
      bitmapFile(`${name}.bmp`, 60, 40, () => [light, light, light]),
    ),
  );
  return three;
}

async function openWindow(page: Page, which: "one" | "all" = "one") {
  if (which === "all") {
    await enter(page, "Library");
    await page.keyboard.press("Control+a");
  }
  await enter(page, "Export");
  await linkButton(page).click();
  await expect(sendWindow(page)).toBeVisible();
}

test("the photo on screen goes with its edits, and the link is there to copy", async ({
  page,
}) => {
  const sending = await answerSending(page);
  const [first] = await openThree(page);
  const title = await generated("The name", word);
  await openWindow(page);
  await sendWindow(page).getByLabel("Name", { exact: true }).fill(title);
  await button(page, "Get a link").click();
  await expect(sendWindow(page).getByText("Link ready")).toBeVisible();

  const [id, link] = onlyLink(sending);
  await expect(sendWindow(page).getByText(sending.addressOf(id))).toBeVisible();
  expect(link.title).toBe(title);
  expect(link.files.map(({ name }) => name)).toEqual([`${first!}.jpg`]);
  expect([...link.files[0]!.bytes!.subarray(0, 2)]).toEqual([0xff, 0xd8]);

  await button(page, "Done").click();
  await expect(sendWindow(page)).toHaveCount(0);
  // They are where they were, and nothing was taken back.
  await expect(linkButton(page)).toBeVisible();
  expect(sending.links.size).toBe(1);
});

test("all the photos go, and each address says why it got no email", async ({
  page,
}) => {
  const sending = await answerSending(page);
  const three = await openThree(page);
  await openWindow(page, "all");
  await expect(sendWindow(page).getByText("3 files")).toBeVisible();
  const someone = `${await generated("Who", word)}@example.com`;
  await sendWindow(page).getByLabel("Email it to").fill(someone);
  await button(page, "Send").click();
  await expect(
    sendWindow(page).getByRole("listitem").filter({ hasText: someone }),
  ).toContainText("Transfert can't email this address yet");
  const [link] = sending.links.values();
  expect(link!.files.map(({ name }) => name).sort()).toEqual(
    three.map((name) => `${name}.jpg`).sort(),
  );
  expect(link!.files.every(({ bytes }) => bytes !== null)).toBe(true);
});

test("what was sent is a release, whose links stay with it", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const sending = await answerSending(page);
  const three = await openThree(page);
  await openWindow(page, "all");
  await button(page, "Get a link").click();
  await expect(sendWindow(page).getByText("Link ready")).toBeVisible();
  const [first] = onlyLink(sending);
  await button(page, "Done").click();
  await expect(page.getByRole("status", { name: "Releases" })).toContainText(
    "Kept as release 1.",
  );

  await enterDetails(page);
  const release = page
    .getByRole("list", { name: "Releases" })
    .getByRole("listitem");
  await expect(release).toHaveCount(1);
  await expect(release).toContainText("Link works until");
  await release.getByRole("button", { name: "Open Release 1" }).click();
  const opened = page.getByRole("dialog", { name: "Release 1", exact: true });
  const links = opened
    .getByRole("list", { name: "Links of the release" })
    .getByRole("listitem");
  await expect(links).toHaveCount(1);
  await expect(links.getByRole("link")).toHaveAttribute(
    ...(["href", sending.addressOf(first)] as const),
  );
  await links.getByRole("button", { name: "Copy link" }).click();
  await expect(links.getByRole("button", { name: "Copied!" })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    sending.addressOf(first),
  );

  // Once more, and it is the same release with another link.
  await opened.getByRole("button", { name: "Send with a link" }).click();
  await button(page, "Get a link").click();
  await expect(sendWindow(page).getByText("Link ready")).toBeVisible();
  const second = [...sending.links.keys()].find((id) => id !== first)!;
  const again = sending.links.get(second)!;
  expect(again.files.map(({ name }) => name).sort()).toEqual(
    three.map((name) => `${name}.jpg`).sort(),
  );
  await button(page, "Done").click();
  await expect(links).toHaveCount(2);
  await expect(links.first().getByRole("link")).toHaveAttribute(
    ...(["href", sending.addressOf(second)] as const),
  );
  await page.keyboard.press("Escape");
  await page.reload();
  await enterDetails(page);
  await expect(release).toHaveCount(1);
  await expect(release).toContainText("Link works until");
});

test("a photo that does not get through is named, and trying again goes on", async ({
  page,
}) => {
  const sending = await answerSending(page);
  await openThree(page);
  await openWindow(page, "all");
  const at = await generated("Which one", fc.integer({ min: 1, max: 2 }));
  sending.lost = new Set([at]);
  await button(page, "Get a link").click();
  await expect(sendWindow(page).getByRole("alert")).toBeVisible();
  const [id, link] = onlyLink(sending);
  await expect(sendWindow(page).getByRole("alert")).toContainText(
    `${link.files[at]!.name} did not get through`,
  );

  sending.lost = new Set();
  await button(page, "Get a link").click();
  await expect(sendWindow(page).getByText("Link ready")).toBeVisible();
  expect([...sending.links.keys()]).toEqual([id]);
  // None went twice.
  expect(sending.puts.sort()).toEqual([0, 1, 2].map((n) => `${id}/${n}`));
});

test("a link that was not finished is taken back with the window", async ({
  page,
}) => {
  const sending = await answerSending(page);
  await openThree(page);
  await openWindow(page);
  sending.lost = new Set([0]);
  await button(page, "Get a link").click();
  await expect(sendWindow(page).getByRole("alert")).toBeVisible();
  expect(sending.links.size).toBe(1);
  await page.keyboard.press("Escape");
  await expect(sendWindow(page)).toHaveCount(0);
  await expect.poll(() => sending.links.size).toBe(0);
});

for (const [who, words] of [
  ["out", "Sign in"],
  ["new", "Allow it"],
] as const) {
  test(`who is ${who} does it in another tab, and comes back to the same photos`, async ({
    page,
    context,
  }) => {
    const sending = await answerSending(page);
    await openThree(page);
    sending.who = who;
    const path = who === "out" ? "sign-in/social" : "link-social";
    await page.route(`**/api/auth/${path}`, (route) =>
      route.fulfill({ json: { url: "/rpc/send?error=refused" } }),
    );
    await openWindow(page);
    const opened = context.waitForEvent("page");
    await button(page, words).click();
    const tab = await opened;
    await expect(tab.getByText("Nothing was allowed")).toBeVisible();
    sending.who = "in";
    await tab.close();
    if (await button(page, "I'm back, go on").isVisible()) {
      await button(page, "I'm back, go on")
        .click({ timeout: 2000 })
        .catch(() => {});
    }
    await expect(button(page, "Get a link")).toBeEnabled();
  });
}

test("the window says what is wrong when nothing answers", async ({ page }) => {
  await answerSending(page);
  await openThree(page);
  await page.route(sendCalls, (route) => route.abort());
  await openWindow(page);
  await expect(sendWindow(page).getByRole("alert")).toContainText(
    "Check your connection",
  );
  await page.unroute(sendCalls);
  await answerSending(page);
  await button(page, "Try again").click();
  await expect(button(page, "Get a link")).toBeEnabled();
});

test.describe("on the narrowest phone", () => {
  test.use(phone(320));
  test("the window fits, before and after, and so does the release", async ({
    page,
  }) => {
    await answerSending(page);
    await openThree(page);
    await page.getByRole("link", { name: "Export", exact: true }).click();
    await linkButton(page).click();
    await expect(button(page, "Get a link")).toBeVisible();
    await expectFitForPhone(page);
    await button(page, "Get a link").click();
    await expect(sendWindow(page).getByText("Link ready")).toBeVisible();
    await expectFitForPhone(page);

    await button(page, "Done").click();
    await openOnPhone(page, "Library");
    await openDetails(page);
    await page.getByRole("tab", { name: "Releases", exact: true }).click();
    await page.getByRole("button", { name: "Open Release 1" }).click();
    const opened = page.getByRole("dialog", { name: "Release 1" });
    const copy = opened.getByRole("button", { name: "Copy link" });
    await expect(copy).toBeInViewport({ ratio: 1 });
    await expectFitForPhone(page);
  });
});
