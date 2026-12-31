import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import { expectFitForPhone, phone } from "@shikanime-studio/config/phone-page";
import { developmentSite } from "@shikanime-studio/design/ports";
import * as fc from "fast-check";
import { serveFade } from "../testings/handing";
import { signIn } from "../testings/people";
import { field, getLink, ready, smallFiles, words } from "../testings/sending";

/**
 * Files that another app of the studio hands over: they are in place, with what
 * was said of them, and whoever sent them goes back with a link.
 */

// A new dev server compiles both pages first.
test.describe.configure({ timeout: 120_000 });

const work = fc.record({
  ...{ title: words, message: words },
  names: smallFiles(1, 4).map((files) => files.map(({ name }) => name)),
});

type Work = typeof work extends fc.Arbitrary<infer A> ? A : never;
const list = (page: Page) => page.getByRole("list", { name: "Files" });
const back = (page: Page) => page.getByRole("link", { name: "Back to Fade" });

async function expectInPlace(page: Page, said: Work) {
  await expect(field(page, "Name")).toHaveValue(said.title);
  await expect(field(page, "Message")).toHaveValue(said.message);
  await expect(list(page).getByRole("listitem")).toHaveCount(said.names.length);
  for (const name of said.names) {
    await expect(list(page)).toContainText(name);
  }
}

test("what an app hands over is in place, is sent, and leads back", async ({
  page,
}) => {
  const fade = await serveFade(page);
  await signIn(page);
  const said = await generated("What is handed over", work);
  await fade.handOver(said);
  await expectInPlace(page, said);
  // It is all still there for who loads the page again.
  await page.reload();
  await expectInPlace(page, said);

  await getLink(page).click();
  await expect(ready(page)).toBeVisible();
  // The app hears of it before anyone goes back.
  await expect.poll(() => fade.asked).toContain("/handed-over");
  await expect(back(page)).toHaveAttribute(
    ...(["href", `${developmentSite("fade")}/projects`] as const),
  );

  // Sent once, it does not come back to be sent again.
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Choose files" }),
  ).toBeVisible();
  await expect(list(page)).toHaveCount(0);
  await expect(page.getByText(said.title).first()).toBeVisible();
});

test("who is signed out reads what waits, and finds it once they are in", async ({
  page,
}) => {
  const fade = await serveFade(page);
  const said = await generated("What is handed over", work);
  await fade.handOver(said);
  await expect(
    page.getByText(/from Fade (is|are) ready\. Sign in/),
  ).toBeVisible();
  await signIn(page);
  await page.reload();
  await expectInPlace(page, said);
});

test("what is not on this device is told, and other files can go", async ({
  page,
}) => {
  await signIn(page);
  const id = await generated("An id of nothing", fc.uuid());
  await expect(async () => {
    await page.goto(`/?handover=${id}`);
    await expect(page.getByRole("alert")).toContainText(
      "are not here any more",
    );
  }).toPass();
  await expect(
    page.getByRole("button", { name: "Choose files" }),
  ).toBeVisible();
});

test("files that were put away are not sent for the app", async ({ page }) => {
  const fade = await serveFade(page);
  await signIn(page);
  const said = await generated("What is handed over", work);
  await fade.handOver(said);
  await expectInPlace(page, said);
  for (const name of said.names) {
    await page.getByRole("button", { name: `Leave out ${name}` }).click();
  }
  await expect(page).toHaveURL(/\/$/);
  await expect(back(page)).toHaveCount(0);
});

test.describe("on the narrowest phone", () => {
  test.use(phone(320));
  test("all of it fits, before and after", async ({ page }) => {
    const fade = await serveFade(page);
    await signIn(page);
    const said = await generated("What is handed over", work);
    await fade.handOver(said);
    await expectInPlace(page, said);
    await expectFitForPhone(page);
    await getLink(page).click();
    await expect(ready(page)).toBeVisible();
    await expect(back(page)).toBeVisible();
    await expectFitForPhone(page);
  });
});
