import type { BrowserContext, Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import { expectFitForPhone, phone } from "@shikanime-studio/config/phone-page";
import { FakePlanning } from "@shikanime-studio/foundation/testings/planning";
import * as fc from "fast-check";
import { bitmapFile } from "../testings/chart";
import { enter, openFolder } from "../testings/folder";
import { FakeSorties } from "../testings/sorties";

/** Sending photos to everyone on a sortie, without leaving Fade. */

const names = fc
  .uniqueArray(fc.stringMatching(/^[a-z][a-z0-9]{3,8}$/), {
    minLength: 3,
    maxLength: 3,
  })
  .map((words) => words.sort());
const sortieChoices = fc.uniqueArray(
  fc.record({
    title: fc.stringMatching(/^[A-Z][a-z]{3,10}$/),
    startsLocal: fc.constantFrom(null, "2027-07-08", "2027-07-08T10:30"),
    place: fc.constantFrom(null, "Nantes"),
    token: fc.uuid(),
  }),
  { minLength: 2, maxLength: 4, selector: ({ title }) => title },
);

const sortieButton = (page: Page) =>
  page.getByRole("button", { name: "A sortie", exact: true });
const dialog = (page: Page) => page.getByRole("dialog", { name: /sortie/ });
const send = (page: Page) =>
  dialog(page).getByRole("button", { name: "Send", exact: true });

const told = (page: Page) => dialog(page).getByText("Everyone on it was told");

/** Three small photos in Fade, and someone who is on some sorties. */
async function begin(page: Page, context: BrowserContext) {
  const three = await generated("The photos", names);
  const sorties = new FakeSorties(
    await generated("The sorties", sortieChoices),
  );
  await sorties.serve(context);
  await openFolder(
    page,
    three.map((name) => bitmapFile(`${name}.bmp`, 60, 40, () => [90, 90, 90])),
  );
  return { three, sorties };
}

test("all chosen photos go to the sortie that was picked", async ({
  page,
  context,
}) => {
  test.slow();
  const { three, sorties } = await begin(page, context);
  await enter(page, "Library");
  await page.keyboard.press("Control+a");
  await enter(page, "Export");
  await sortieButton(page).click();
  const picked = sorties.sorties.at(-1)!;
  const radio = (title: string) =>
    dialog(page).getByRole("radio", { name: title });
  await expect(radio(sorties.sorties[0]!.title)).toBeChecked();
  await radio(picked.title).check();
  await send(page).click();
  await expect(
    dialog(page).getByText(
      `3 photos are in “${picked.title}”. Everyone on it was told.`,
    ),
  ).toBeVisible({ timeout: 60_000 });
  const [sent] = [...sorties.sent.values()];
  expect(sorties.sent.size).toBe(1);
  expect(sent).toMatchObject({ sortie: picked.token, isShown: true });
  expect([...sent!.names].sort()).toEqual(three.map((name) => `${name}.jpg`));
  for (const bytes of sent!.files.values())
    expect([...bytes.subarray(0, 2)]).toEqual([0xff, 0xd8]);
  expect(sent!.files.size).toBe(3);
  await expect(
    dialog(page).getByRole("link", { name: "Open the sortie" }),
  ).toHaveAttribute("href", new RegExp(`/s/${picked.token}#files$`));
  await page.keyboard.press("Escape");
  await expect(dialog(page)).toBeHidden();
});

test("a failure tells nobody, and trying again goes on", async ({
  page,
  context,
}) => {
  test.slow();
  const { sorties } = await begin(page, context);
  sorties.isConnected = false;
  await enter(page, "Export");
  await sortieButton(page).click();
  await send(page).click();
  const alert = dialog(page).getByRole("alert");
  await expect(alert).toContainText("Sorties needs your permission", {
    timeout: 30_000,
  });
  await context.route("**/transfert", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: "<script>window.close()</script>",
    }),
  );
  sorties.isConnected = true;
  sorties.uploads.losing = 1;
  // It goes again by itself once the window of Sorties is closed.
  const asking = page.waitForEvent("popup");
  await dialog(page)
    .getByRole("button", { name: "Allow sending with Transfert" })
    .click();
  await asking;
  await expect(alert).toContainText("did not get through");
  expect([...sorties.sent.values()].some(({ isShown }) => isShown)).toBe(false);
  await send(page).click();
  await expect(told(page)).toBeVisible();
  expect(sorties.sent.size).toBe(1);
});

test("the permission is given in a window, and the photos stay open", async ({
  page,
  context,
}) => {
  const { sorties } = await begin(page, context);
  sorties.isAllowed = false;
  await enter(page, "Export");
  await sortieButton(page).click();
  await expect(
    dialog(page).getByText("Fade needs your permission"),
  ).toBeVisible();
  const asking = page.waitForEvent("popup");
  await dialog(page).getByRole("button", { name: "Connect Sorties" }).click();
  const asked = await asking;
  await expect.poll(() => asked.isClosed(), { timeout: 30_000 }).toBe(true);
  await expect(send(page)).toBeEnabled({ timeout: 30_000 });
});

test("who is on no sortie plans one there, and sends to it", async ({
  page,
  context,
}) => {
  test.slow();
  const { sorties } = await begin(page, context);
  sorties.sorties = [];
  const planning = new FakePlanning((sortie) => {
    sorties.sorties = [sortie];
  });
  planning.isAllowed = false;
  await planning.serve(context);
  await enter(page, "Export");
  await sortieButton(page).click();
  await expect(dialog(page).getByText("You are on no sortie")).toBeVisible();
  const asking = page.waitForEvent("popup");
  await dialog(page).getByRole("button", { name: "Connect Sorties" }).click();
  const asked = await asking;
  await expect.poll(() => asked.isClosed(), { timeout: 30_000 }).toBe(true);
  const title = await generated(
    "The title",
    fc.stringMatching(/^[A-Z][a-z]{5,9}$/),
  );
  await dialog(page).getByLabel("Title").fill(title);
  await dialog(page).getByRole("button", { name: "Plan the sortie" }).click();
  await expect(dialog(page).getByRole("radio", { name: title })).toBeChecked();
  await send(page).click();
  await expect(told(page)).toBeVisible({ timeout: 60_000 });
  const [token] = [...planning.planned.keys()];
  expect([...sorties.sent.values()]).toMatchObject([{ sortie: token }]);
});

test.describe("on the narrowest phone", () => {
  test.use(phone(320));
  test("the window fits, and the photo goes", async ({ page, context }) => {
    await begin(page, context);
    await page.getByRole("link", { name: "Export", exact: true }).click();
    await sortieButton(page).click();
    await expect(send(page)).toBeVisible();
    await expectFitForPhone(page);
    await send(page).click();
    await expect(told(page)).toBeVisible({ timeout: 60_000 });
  });
});
