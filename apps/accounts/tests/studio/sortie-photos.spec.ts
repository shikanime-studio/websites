import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import { developmentSite } from "@shikanime-studio/design/ports";
import * as fc from "fast-check";
import { answer, enterApp, person, pressUntil } from "./people";

/**
 * The photos of a sortie become a project in Fade, and the finished ones come
 * back to everyone on it. Nothing stands in for any of the four apps.
 */

const sorties = developmentSite("sorties");
const fade = developmentSite("fade");
const picture = "_DSC0385.JPG";
const path = new URL(
  `../../../fade/tests/e2e/fixtures/${picture}`,
  import.meta.url,
).pathname;

const files = (page: Page) => page.getByRole("region", { name: "Files" });

/** In the Library of Fade, where a project opens. */
const photo = (page: Page) =>
  page.getByRole("button", { name: `Select ${picture}` });

/** Opens what a sortie keeps aside until its day. */
async function openFiles(page: Page) {
  const more = page.getByRole("main").getByRole("button", { name: /^More\b/ });
  await expect(async () => {
    if (!(await files(page).isVisible())) await more.click({ timeout: 2000 });
    await expect(files(page)).toBeVisible({ timeout: 2000 });
  }).toPass();
}

/** Presses what needs a yes in Accounts, and says it. */
async function allow(page: Page, name: string) {
  await pressUntil(files(page).getByRole("button", { name }), () =>
    page.waitForURL(/\/consent\?/, { timeout: 15_000 }),
  );
  await answer(page, "Allow");
  await page.waitForURL(`${sorties}/**`);
  await openFiles(page);
}

test("photos of a sortie are edited in Fade, and everyone gets the finished ones", async ({
  browser,
}) => {
  test.setTimeout(900_000);
  const title = await generated(
    "The sortie",
    fc.stringMatching(/^[A-Z][a-z]{5,9}$/),
  );
  const host = await person(browser);
  const guest = await person(browser);
  // As on a phone, where nothing is saved to a folder.
  await host.page.context().addInitScript(() => {
    Reflect.deleteProperty(window, "showDirectoryPicker");
  });
  await enterApp(host, "fade");
  await enterApp(host, "sorties");
  await enterApp(guest, "sorties");

  const link =
    await test.step("the host plans it and adds a photo", async () => {
      const { page } = host;
      await page.goto(sorties, { waitUntil: "networkidle" });
      await page.getByLabel("Title").fill(title);
      await page.getByRole("button", { name: "Get the link" }).click();
      await page.waitForURL(/\/s\/[0-9a-f]{24}$/);
      const link = page.url();
      await openFiles(page);
      await allow(page, "Allow sending with Transfert");
      await files(page).locator("input[type=file]").setInputFiles(path);
      await expect(files(page).getByText(/^From .+, until /)).toBeVisible();
      return link;
    });

  await test.step("the guest joins, and has nothing to edit", async () => {
    const { page } = guest;
    await page.goto(link, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Join" }).click();
    await openFiles(page);
    await expect(files(page).getByText(/^From .+, until /)).toBeVisible();
    await expect(files(page).getByText("Edit in Fade")).toHaveCount(0);
  });

  const sending = host.page.getByRole("dialog", {
    name: "Send with Transfert",
  });
  await test.step("the host edits it in Fade, once that is allowed", async () => {
    const { page } = host;
    await allow(page, "Edit in Fade");
    await files(page).getByRole("button", { name: "Edit in Fade" }).click();
    await page.waitForURL(`${fade}/**`);
    await expect(photo(page)).toBeVisible({
      timeout: 240_000,
    });
  });

  await test.step("the host sends the finished photo", async () => {
    const { page } = host;
    await page
      .getByRole("banner")
      .getByRole("link", { name: "Export", exact: true })
      .click();
    await page.getByRole("button", { name: "Send with a link" }).click();
    const opened = page.context().waitForEvent("page");
    await sending.getByRole("button", { name: "Allow it" }).click();
    const tab = await opened;
    const closed = tab.waitForEvent("close");
    await answer(tab, "Allow").catch((error: unknown) => {
      if (!tab.isClosed()) throw error;
    });
    await closed;
    const goOn = sending.getByRole("button", { name: "I'm back, go on" });
    await expect(async () => {
      if (await goOn.isVisible()) await goOn.click({ timeout: 2000 });
      await expect(sending.getByLabel("Name", { exact: true })).toHaveValue(
        title,
        { timeout: 5000 },
      );
    }).toPass();
    await sending.getByRole("button", { name: "Get a link" }).click();
    await expect(sending.getByText("Link ready")).toBeVisible({
      timeout: 180_000,
    });
  });
  const sent = await sending.locator("code").textContent();

  await test.step("both find it on the sortie", async () => {
    for (const { page } of [guest, host]) {
      await page.goto(link, { waitUntil: "networkidle" });
      await openFiles(page);
      const finished = files(page)
        .getByRole("listitem")
        .filter({ hasText: "1 finished photo · Release 1" });
      await expect(finished.getByRole("link")).toHaveAttribute(
        ...(["href", sent ?? ""] as const),
      );
    }
    await expect(files(guest.page).getByText("Project in Fade")).toHaveCount(0);
  });

  await test.step("the host goes back to the same project", async () => {
    const { page } = host;
    await files(page).getByRole("link", { name: "Open in Fade" }).click();
    await page.waitForURL(`${fade}/**`);
    await expect(photo(page)).toBeVisible({
      timeout: 120_000,
    });
  });
});
