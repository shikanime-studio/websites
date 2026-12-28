import type { Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { checkAddress, DriveOwner, signIn } from "./people";
import { samples } from "./sample";

/** The drive, against the real server, database and bucket. */

test.describe.configure({ mode: "serial" });

const openDrive = (page: Page, title: string) =>
  // A new dev server may reload the page while it compiles the app.
  expect(async () => {
    await page.goto("/drive");
    await expect(page.getByRole("heading", { name: title })).toBeVisible({
      timeout: 10_000,
    });
  }).toPass({ timeout: 60_000 });

const act = async (page: Page, name: string, action: string) => {
  await page.getByRole("button", { name: `Actions for ${name}` }).click();
  await page.getByRole("menuitem", { name: action }).click();
};

/** A folder of its own for each test, open. */
async function newFolder(page: Page) {
  const name = `Folder ${randomUUID()}`;
  await page.getByRole("button", { name: "New folder" }).click();
  await page.getByLabel("Name").fill(name);
  await page.getByRole("button", { name: "Create" }).click();
  await page.getByRole("link", { name }).click();
  await expect(page.getByRole("heading", { name })).toBeVisible();
  await expect(page.getByText("Nothing here yet")).toBeVisible();
  return name;
}

test("who has no drive is told so, and is not shown the way", async ({
  page,
}) => {
  await openDrive(page, "The drive is for a few people");
  await signIn(page);
  await openDrive(page, "The drive is for a few people");
  await page.goto("/");
  await expect(
    page.getByRole("button", { name: "Choose files" }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "Drive" })).toHaveCount(0);
});

test("the header says who is signed in, and signs them out", async ({
  page,
}) => {
  await signIn(page);
  await page.goto("/");
  const header = page.getByRole("banner");
  await header.getByRole("button", { name: "Someone" }).click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  await expect(header.getByRole("button", { name: "Sign in" })).toBeVisible();
});

test.describe("with a drive", () => {
  test.beforeEach(async ({ page }) => {
    await signIn(page, DriveOwner);
    checkAddress(DriveOwner);
    await openDrive(page, "Your files");
  });

  test("files are kept, shown, saved, sent and deleted", async ({
    page,
    browser,
  }) => {
    const folder = await newFolder(page);
    const files = page
      .getByRole("list", { name: "Files" })
      .getByRole("listitem");
    const input = page.getByLabel("Files to add");
    const [photo, raf] = samples as [(typeof samples)[0], (typeof samples)[0]];
    await input.setInputFiles([...samples]);
    await expect(files).toHaveCount(samples.length);
    // The same again is another file, not a replacement.
    await input.setInputFiles(photo);
    await expect(files).toHaveCount(samples.length + 1);
    await expect(
      page.getByText("photo (2).jpg", { exact: true }),
    ).toBeVisible();

    await page.reload();
    await expect(files).toHaveCount(samples.length + 1);
    await page.getByRole("button", { name: `Preview ${raf.name}` }).click();
    const shown = page.getByRole("img", { name: raf.name, exact: true });
    await expect
      .poll(() =>
        shown.evaluate((image) => (image as HTMLImageElement).naturalWidth),
      )
      .toBeGreaterThan(0);
    await page.goBack();
    await expect(page.getByRole("dialog")).toHaveCount(0);

    const download = page.waitForEvent("download");
    await act(page, photo.name, "Download");
    const saved = await download;
    expect(saved.suggestedFilename()).toBe(photo.name);
    expect(readFileSync(await saved.path())).toEqual(photo.buffer);

    // Two of them behind a link, for someone who is not signed in.
    await page.getByRole("checkbox", { name: `Choose ${photo.name}` }).check();
    await page.getByRole("checkbox", { name: `Choose ${raf.name}` }).check();
    await expect(page.getByText("2 chosen")).toBeVisible();
    await page.getByRole("button", { name: "Send a link" }).click();
    await expect(page.getByText("Link ready")).toBeVisible();
    const address = await page
      .getByRole("dialog")
      .locator("code")
      .textContent();
    const receiver = await browser.newPage();
    await receiver.goto(address ?? "");
    await expect(receiver.getByText("2 files ready")).toBeVisible();
    const received = receiver.waitForEvent("download");
    await receiver
      .getByRole("button", { name: `Preview ${photo.name}` })
      .click();
    await receiver
      .getByRole("link", { name: `Download ${photo.name}` })
      .click();
    expect(readFileSync(await (await received).path())).toEqual(photo.buffer);
    await receiver.close();
    await page.getByRole("button", { name: "Done" }).click();
    await expect(page.getByText("2 chosen")).toHaveCount(0);

    await act(page, photo.name, "Delete");
    await page.getByRole("button", { name: "Delete", exact: true }).click();
    await expect(files).toHaveCount(samples.length);

    await page.getByRole("link", { name: "Your files" }).click();
    await act(page, folder, "Delete");
    await page.getByRole("button", { name: "Delete", exact: true }).click();
    await expect(page.getByRole("link", { name: folder })).toHaveCount(0);
  });

  test("on a phone, going back goes up, and it says what went wrong", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const folder = await newFolder(page);
    const inner = await newFolder(page);
    // The line under the header has every folder on the way, and shows the end.
    const way = page.getByRole("navigation", { name: "Where this page is" });
    await expect(way.getByRole("listitem")).toHaveText([
      "Your files",
      folder,
      inner,
    ]);
    await expect(way.getByText(inner)).toBeInViewport({ ratio: 1 });
    await way.getByRole("link", { name: folder }).click();
    await expect(page.getByRole("heading", { name: folder })).toBeVisible();
    await way.getByRole("link", { name: "Your files" }).click();
    await expect(
      page.getByRole("heading", { name: "Your files" }),
    ).toBeVisible();
    await expect(way).toHaveCount(0);
    await page.goBack();
    await expect(page.getByRole("heading", { name: folder })).toBeVisible();
    await page.goForward();
    await expect(
      page.getByRole("heading", { name: "Your files" }),
    ).toBeVisible();
    await page.getByRole("button", { name: "New folder" }).click();
    await page.getByLabel("Name").fill(folder);
    await page.getByRole("button", { name: "Create" }).click();
    await expect(
      page.getByLabel("Notifications").getByText("There is already something"),
    ).toBeVisible();
    await page.keyboard.press("Escape");
    // Nothing is wider than the screen.
    const width = await page.evaluate(
      () => document.documentElement.scrollWidth,
    );
    expect(width).toBeLessThanOrEqual(390);
    await page.getByRole("link", { name: "Home", exact: true }).click();
    await expect(
      page.getByRole("button", { name: "Choose files" }),
    ).toBeVisible();
  });
});
