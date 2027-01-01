import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";
import { shoot } from "@shikanime-studio/config/pictures";
import { FakeBoites } from "../../../transfert/tests/testings/boites";
import { allowFrom } from "../testings/allowing";
import { planSortie } from "../testings/links";
import { enterApp, person } from "../testings/people";

/** The pictures of the news of Transfert, and of Sorties where both meet. */

const News = new URL("../../../transfert/whats-new/", import.meta.url);
const SortiesNews = new URL("../../../sorties/whats-new/", import.meta.url);

const fixturesFolder = new URL(
  "../../../fade/tests/e2e/fixtures/",
  import.meta.url,
);
const photo = fileURLToPath(new URL("_DSC0385.JPG", fixturesFolder));

test("who gets a link", async ({ browser }) => {
  const mika = await person(browser, {
    name: "Mika",
    viewport: { width: 900, height: 680 },
    deviceScaleFactor: 2,
  });
  const { page } = mika;
  await enterApp(mika, "transfert");
  await page.locator("input[type=file]").first().setInputFiles(photo);
  await expect(page.locator("main img")).toBeVisible();
  const to = page.getByRole("textbox", { name: "Send it to" });
  for (const one of ["@ren", "sora@example.com"]) {
    await to.fill(one);
    await to.press("Enter");
  }
  await to.fill("yuki@example.com");
  await to.evaluate((field) => {
    field.scrollIntoView({ block: "center", behavior: "instant" });
  });
  await shoot(News, page, "emails");
});

/** And those of the news of every app. */
const Everywhere = new URL(
  "../../../../packages/foundation/src/whats-new/",
  import.meta.url,
);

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

test("the files of a sortie, on its page", async ({ browser }) => {
  const mika = await person(browser, {
    name: "Mika",
    viewport: { width: 900, height: 680 },
    deviceScaleFactor: 2,
  });
  const { page } = mika;
  await enterApp(mika, "sorties");
  await planSortie(page, "A day in Yokohama");
  await allowFrom(
    page.getByRole("button", { name: "Allow sending with Transfert" }),
  );
  const files = page.getByRole("region", { name: "Files" });
  const names = ["Harbour.jpg", "Lighthouse.jpg", "Pier.jpg"];
  const fixtures = ["_DSC0385.JPG", "_DSC0455.JPG", "_DSC0466.JPG"];
  await files.locator("input[type=file]").setInputFiles(
    await Promise.all(
      names.map(async (name, at) => ({
        name,
        mimeType: "image/jpeg",
        buffer: await readFile(new URL(fixtures[at] ?? "", fixturesFolder)),
      })),
    ),
  );
  await files.getByRole("button", { name: "See files" }).click();
  await expect(files.locator("img")).toHaveCount(names.length);
  await page.waitForLoadState("networkidle");
  await expect(page.getByText("Files sent")).toHaveCount(0);
  await files.evaluate((part) => {
    part.scrollIntoView({ block: "center", behavior: "instant" });
  });
  await shoot(SortiesNews, page, "files");
});
