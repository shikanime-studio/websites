import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";
import { shoot } from "@shikanime-studio/config/pictures";
import { FakeBoites } from "../../../transfert/tests/testings/boites";
import { enterApp, person } from "../testings/people";

/** The pictures of the news of Transfert, taken from there. */

const News = new URL("../../../transfert/whats-new/", import.meta.url);

/** And those of the news of every app. */
const Everywhere = new URL(
  "../../../../packages/foundation/src/whats-new/",
  import.meta.url,
);

const photo = fileURLToPath(
  new URL("../../../fade/tests/e2e/fixtures/_DSC0385.JPG", import.meta.url),
);

test("who gets a link by email", async ({ browser }) => {
  const mika = await person(browser, {
    name: "Mika",
    viewport: { width: 900, height: 680 },
    deviceScaleFactor: 2,
  });
  const { page } = mika;
  await enterApp(mika, "transfert");
  await page.locator("input[type=file]").first().setInputFiles(photo);
  await expect(page.locator("main img")).toBeVisible();
  const to = page.getByRole("textbox", { name: "Email it to" });
  for (const one of ["ren@example.com", "sora@example.com"]) {
    await to.fill(one);
    await to.press("Enter");
  }
  await to.fill("yuki@example.com");
  await to.evaluate((field) => {
    field.scrollIntoView({ block: "center", behavior: "instant" });
  });
  await shoot(News, page, "emails");
});

test("files chosen from Boites", async ({ browser }) => {
  const mika = await person(browser, {
    name: "Mika",
    viewport: { width: 900, height: 680 },
    deviceScaleFactor: 2,
  });
  const { page } = mika;
  const bytes = await readFile(photo);
  const names = ["Harbour.jpg", "Lighthouse.jpg", "Market.jpg", "Pier.jpg"];
  await new FakeBoites(
    Object.fromEntries(names.map((name) => [`Yokohama/${name}`, bytes])),
  ).serve(page.context());
  await enterApp(mika, "transfert");
  await page.getByRole("button", { name: "Choose from Boites" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Yokohama" }).click();
  await dialog.getByRole("checkbox", { name: "Harbour.jpg" }).check();
  await dialog.getByRole("checkbox", { name: "Pier.jpg" }).check();
  await shoot(News, page, "boites");
});

test("a part that can't be read", async ({ browser }) => {
  const { page } = await person(browser, {
    name: "Mika",
    viewport: { width: 900, height: 680 },
    deviceScaleFactor: 2,
  });
  await page.route("**/api/auth/list-sessions", (route) => route.abort());
  await page.goto("/settings/security");
  const again = page.getByRole("button", { name: "Try again" });
  await expect(again).toBeVisible();
  await shoot(Everywhere, page, "again");
});
