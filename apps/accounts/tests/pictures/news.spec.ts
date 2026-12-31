import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";
import { shoot } from "@shikanime-studio/config/pictures";
import { enterApp, person } from "../studio/people";

/** The pictures of Transfert's news, taken from Transfert itself. */

const News = new URL("../../../transfert/whats-new/", import.meta.url);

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
