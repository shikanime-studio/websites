import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import { developmentSite } from "@shikanime-studio/design/ports";
import * as fc from "fast-check";
import { headerLink, startProject, withoutFolders } from "../testings/fade";
import { answer, enterApp, person, pressUntil } from "../testings/people";

/**
 * A photo goes from Fade to everyone on a sortie, by way of Transfert. Nothing
 * stands in for any of the apps.
 */

const sorties = developmentSite("sorties");
const titles = fc.stringMatching(/^[A-Z][a-z]{5,9}$/);
const files = (page: Page) => page.getByRole("region", { name: "Files" });
const dialog = (page: Page) => page.getByRole("dialog", { name: /sortie/ });

/** Allows what the window asks, which closes by itself after that. */
async function allowInWindow(page: Page) {
  const asking = page.waitForEvent("popup");
  await dialog(page).getByRole("button", { name: "Connect Sorties" }).click();
  const asked = await asking;
  await asked.waitForURL(/\/consent\?/, { timeout: 60_000 });
  const closed = asked.waitForEvent("close", { timeout: 60_000 });
  await asked.getByRole("button", { name: "Allow", exact: true }).click();
  await closed;
}

/** On the page of the sortie, which Fade opens beside itself. */
async function allowTransfert(page: Page) {
  const opening = page.waitForEvent("popup");
  await dialog(page).getByRole("link", { name: "Open the sortie" }).click();
  const sortie = await opening;
  await pressUntil(
    files(sortie).getByRole("button", { name: "Allow sending with Transfert" }),
    () => sortie.waitForURL(/\/consent\?/, { timeout: 15_000 }),
  );
  await answer(sortie, "Allow");
  await sortie.waitForURL(`${sorties}/s/**`);
  await sortie.close();
}

test("a photo is sent from Fade to a sortie", async ({ browser }) => {
  test.setTimeout(600_000);
  const title = await generated("The sortie", titles);
  const host = await person(browser);
  const { page } = host;
  await withoutFolders(page);
  await enterApp(host, "sorties");

  const link = await test.step("they plan a sortie", async () => {
    await page.goto(sorties, { waitUntil: "networkidle" });
    // What is written before the page is alive is lost.
    await expect(async () => {
      await page.getByLabel("Title").fill(title, { timeout: 2000 });
      await page.getByRole("button", { name: "Get the link" }).click();
      await page.waitForURL(/\/s\/[0-9a-f]{24}$/, { timeout: 15_000 });
    }).toPass({ timeout: 90_000 });
    return page.url();
  });

  await test.step("they open a photo in Fade", async () => {
    await enterApp(host, "fade");
    await startProject(page, title);
    await headerLink(page, "Export").click();
  });

  await test.step("they let Fade send to their sorties", async () => {
    await page.getByRole("button", { name: "A sortie", exact: true }).click();
    await allowInWindow(page);
    await expect(
      dialog(page).getByRole("radio", { name: title }),
    ).toBeChecked();
  });

  const send = dialog(page).getByRole("button", { name: "Send", exact: true });
  await test.step("they let Sorties send with Transfert", async () => {
    await send.click();
    await expect(dialog(page).getByRole("alert")).toContainText(
      "Sorties needs your permission",
      { timeout: 60_000 },
    );
    await allowTransfert(page);
  });

  await test.step("the photo is on the page of the sortie", async () => {
    await send.click();
    await expect(dialog(page).getByText("Everyone on it was told")).toBeVisible(
      { timeout: 120_000 },
    );
    await page.goto(link);
    await expect(files(page).getByText(/^1 file ·/)).toBeVisible();
    await expect(files(page).getByText(/^From .+, until /)).toBeVisible();
  });
});
