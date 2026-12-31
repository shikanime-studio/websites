import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import { expectFitForPhone, phone } from "@shikanime-studio/config/phone-page";
import * as fc from "fast-check";
import { bitmapFile } from "./chart";
import {
  enter,
  enterLibrary,
  openDetails,
  openFolder,
  openOnPhone,
} from "./folder";
import { goToTransfert, serveTransfert } from "./transfert";

/**
 * Sending photos to anyone with a link. Fade hands them over to Transfert, where
 * the link is made, and finds it again for their release.
 */

const word = fc.stringMatching(/^[a-z][a-z0-9]{3,8}$/);
// The first by its name is the one that opens.
const names = fc
  .uniqueArray(word, { minLength: 3, maxLength: 3 })
  .map((words) => words.sort());
const shade = fc.integer({ min: 40, max: 200 });

const linkButton = (page: Page) =>
  page.getByRole("button", { name: "Send with a link", exact: true });
const releases = (page: Page) =>
  page.getByRole("list", { name: "Releases" }).getByRole("listitem");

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

async function chooseAll(page: Page) {
  await enter(page, "Library");
  await page.keyboard.press("Control+a");
}

test("the photo on screen goes to Transfert with its edits, in the same tab", async ({
  page,
  context,
}) => {
  const transfert = await serveTransfert(page);
  const [first] = await openThree(page);
  await enter(page, "Export");
  await expect(linkButton(page)).toHaveAttribute("data-leaving");
  await linkButton(page).hover();
  await expect(page.getByText("Opens Transfert").first()).toBeVisible();
  const { pathname, search } = new URL(page.url());
  const { files, back, title } = await goToTransfert(page, transfert);
  expect(files.map(({ name }) => name)).toEqual([`${first!}.jpg`]);
  expect([...files[0]!.bytes.subarray(0, 2)]).toEqual([0xff, 0xd8]);
  expect(back).toBe(`${pathname}${search}`);
  expect(title).not.toBe("");
  expect(context.pages()).toHaveLength(1);
});

test("a release has its link once it is made, and none before", async ({
  page,
}) => {
  test.slow();
  const transfert = await serveTransfert(page);
  const three = await openThree(page);
  await chooseAll(page);
  await enter(page, "Export");
  const { files, back } = await goToTransfert(page, transfert);
  const expected = three.map((name) => `${name}.jpg`).sort();
  expect(files.map(({ name }) => name).sort()).toEqual(expected);
  expect(files.every(({ bytes }) => bytes.length > 0)).toBe(true);

  // They come back without having sent them.
  await page.goto(back);
  await enterLibrary(page, "Project");
  await expect(releases(page)).toHaveCount(1);
  await expect(releases(page)).toContainText("No link works at the moment");

  // They send it, and Transfert opens the page of Fade that finds the link.
  const { url } = transfert.sendLast();
  await page.goto("/handed-over");
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          new Promise((resolve) => {
            const opening = indexedDB.open("fade-handed-over");
            opening.onsuccess = () => {
              const count = opening.result
                .transaction("releases")
                .objectStore("releases")
                .count();
              count.onsuccess = () => resolve(count.result);
              opening.result.close();
            };
          }),
      ),
    )
    .toBe(0);
  await page.goto(back);
  await enterLibrary(page, "Project");
  await expect(releases(page)).toContainText("Link works until");
  await releases(page).getByRole("button", { name: "Open Release 1" }).click();
  const opened = page.getByRole("dialog", { name: "Release 1", exact: true });
  const links = opened
    .getByRole("list", { name: "Links of the release" })
    .getByRole("listitem");
  await expect(links.getByRole("link")).toHaveAttribute("href", url);

  // Once more, and it is the same release with another link.
  const again = await goToTransfert(page, transfert);
  expect(again.files.map(({ name }) => name).sort()).toEqual(expected);
  const second = transfert.sendLast();
  await page.goto(back);
  await enterLibrary(page, "Project");
  await expect(releases(page)).toHaveCount(1);
  await releases(page).getByRole("button", { name: "Open Release 1" }).click();
  await expect(links).toHaveCount(2);
  await expect(links.first().getByRole("link")).toHaveAttribute(
    ...(["href", second.url] as const),
  );
});

for (const [state, words] of [
  ["full", "has no room for these files"],
  ["away", "Transfert does not answer now"],
] as const) {
  test(`who can't hand photos over stays and learns that Transfert is ${state}`, async ({
    page,
  }) => {
    test.slow();
    const transfert = await serveTransfert(page);
    await openThree(page);
    await enter(page, "Export");
    const before = page.url();
    transfert.state = state;
    await linkButton(page).click();
    await expect(page.getByRole("alert").getByText(words)).toBeVisible({
      timeout: 45_000,
    });
    expect(page.url()).toBe(before);
    // Nothing was sent, so nothing was kept as such.
    transfert.state = "here";
    await goToTransfert(page, transfert);
  });
}

test.describe("on the narrowest phone", () => {
  test.use(phone(320));
  test("the photos go, and their release fits with its link", async ({
    page,
  }) => {
    const transfert = await serveTransfert(page);
    await openThree(page);
    await page.getByRole("link", { name: "Export", exact: true }).click();
    await expect(linkButton(page)).toBeVisible();
    await expectFitForPhone(page);
    const { back } = await goToTransfert(page, transfert);
    transfert.sendLast();
    await page.goto(back);
    await openOnPhone(page, "Library");
    await openDetails(page);
    await page.getByRole("tab", { name: "Releases", exact: true }).click();
    await expect(releases(page)).toContainText("Link works until");
    await page.getByRole("button", { name: "Open Release 1" }).click();
    const opened = page.getByRole("dialog", { name: "Release 1" });
    const copy = opened.getByRole("button", { name: "Copy link" });
    await expect(copy).toBeInViewport({ ratio: 1 });
    await expectFitForPhone(page);
  });
});
