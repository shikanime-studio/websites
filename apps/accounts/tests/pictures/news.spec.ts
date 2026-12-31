import type { Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";
import { shoot } from "@shikanime-studio/config/pictures";
import { developmentSite } from "@shikanime-studio/design/ports";
import { formOf, write } from "../../../support/tests/e2e/writing";
import { FakeBoites } from "../../../transfert/tests/e2e/boites";
import { changeDatabase } from "../e2e/local-database";
import { enterApp, person } from "../studio/people";

/** The pictures of the news of Transfert and Support, taken from there. */

const News = new URL("../../../transfert/whats-new/", import.meta.url);
const SupportNews = new URL("../../../support/whats-new/", import.meta.url);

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

const support = developmentSite("support");

/** Opens a ticket on Support's first page. */
async function openTicket(page: Page, about: string, message: string) {
  await page.goto(`${support}/?about=${about}`);
  await write(page, message);
  await formOf(page).send.click();
  await expect(formOf(page).arrived).toBeVisible();
}

test("a ticket and its answer", async ({ browser }) => {
  const look = {
    viewport: { width: 1280, height: 800 },
    deviceScaleFactor: 2,
  };
  const email = `${crypto.randomUUID()}@example.com`;
  const sora = await person(browser, { ...look, name: "Sora", email });
  await changeDatabase("node", [
    "scripts/give-role.mjs",
    ...["--email", email, "--role", "support", "--local"],
  ]);
  await enterApp(sora, "support");

  const mika = await person(browser, {
    ...{ ...look, name: "Mika" },
    // They have an address that nobody else can have.
    email: `mika-${crypto.randomUUID().slice(0, 4)}@example.com`,
  });
  await enterApp(mika, "support");
  const { page } = mika;
  await openTicket(page, "sorties", "Can a sortie have two meeting places?");
  await openTicket(
    page,
    "fade",
    "The crop forgets the ratio I chose.\nI have to pick 4:5 again for each photo.",
  );

  const theirs = sora.page.getByRole("main");
  await sora.page.goto(`${support}/inbox`);
  await theirs
    .getByRole("link", { name: /^The crop forgets/ })
    .first()
    .click();
  await theirs
    .getByRole("textbox", { name: /^Your answer/ })
    .fill(
      "Thank you, Mika. That is a fault of ours. We are mending it, and I will tell you here once it is out.",
    );
  await theirs.getByRole("button", { name: "Send" }).click();
  await expect(theirs.getByRole("log")).toContainText("Thank you, Mika");

  await page.goto(support);
  const main = page.getByRole("main");
  await main.getByRole("link", { name: /^The crop forgets/ }).click();
  await expect(main.getByRole("log")).toContainText("Thank you, Mika");
  await page.setViewportSize({ width: 900, height: 680 });
  await shoot(SupportNews, page, "ticket");
});
