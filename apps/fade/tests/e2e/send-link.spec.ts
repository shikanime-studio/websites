import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import { expectFitForPhone, phone } from "@shikanime-studio/config/phone-page";
import * as fc from "fast-check";
import { bitmapFile } from "../testings/chart";
import { enter, openFolder } from "../testings/folder";
import { goToTransfert, serveTransfert } from "../testings/transfert";

/**
 * Sending photos to anyone with a link. Fade hands them over to Transfert, where
 * the link is made.
 */

const word = fc.stringMatching(/^[a-z][a-z0-9]{3,8}$/);
// The first by its name is the one that opens.
const names = fc
  .uniqueArray(word, { minLength: 3, maxLength: 3 })
  .map((words) => words.sort());
const shade = fc.integer({ min: 40, max: 200 });

const linkButton = (page: Page) =>
  page.getByRole("button", { name: "A Transfert link", exact: true });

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

test("all chosen photos go together, and once more after that", async ({
  page,
}) => {
  test.slow();
  const transfert = await serveTransfert(page);
  const three = await openThree(page);
  const expected = three.map((name) => `${name}.jpg`).sort();
  await chooseAll(page);
  await enter(page, "Export");
  const sent = async () => {
    const { files, back } = await goToTransfert(page, transfert);
    expect(files.map(({ name }) => name).sort()).toEqual(expected);
    expect(files.every(({ bytes }) => bytes.length > 0)).toBe(true);
    await page.goto(back);
    await expect(linkButton(page)).toBeVisible();
  };
  await sent();
  await chooseAll(page);
  await enter(page, "Export");
  await sent();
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
  test("the button fits, and the photo goes", async ({ page }) => {
    const transfert = await serveTransfert(page);
    await openThree(page);
    await page.getByRole("link", { name: "Export", exact: true }).click();
    await expect(linkButton(page)).toBeVisible();
    await expectFitForPhone(page);
    await goToTransfert(page, transfert);
  });
});
