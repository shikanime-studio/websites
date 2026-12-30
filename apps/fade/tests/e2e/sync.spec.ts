import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { FakeDrive } from "./drive";
import {
  enter,
  enterDetails,
  fixture,
  leaveSettings,
  openFolder,
  openSettings,
  photo,
  press,
  slider,
  versions,
} from "./folder";

/** One folder on two computers, by way of the drive. */

const camera = fixture("_DSC0385.JPG");

test.beforeEach(() => {
  test.setTimeout(180_000);
});

async function connect(page: Page) {
  await openSettings(page, "drive");
  await page.getByRole("button", { name: "Connect drive" }).click();
}

async function connectAndSync(page: Page) {
  await connect(page);
  await expect(
    page.getByRole("button", { name: "Disconnect drive" }),
  ).toBeVisible();
  await leaveSettings(page);
  await enterDetails(page);
  await page.getByRole("switch", { name: "Sync this project" }).click();
  await expect(page.getByText("Everything is synced")).toBeVisible();
  await enter(page, "Color");
}

test("edits made on two computers reach both, and none is lost", async ({
  browser,
}) => {
  const drive = new FakeDrive();
  const contexts = await Promise.all([
    browser.newContext(),
    browser.newContext(),
  ]);
  const [mine, theirs] = (await Promise.all(
    contexts.map(async (context) => {
      await drive.serve(context);
      return context.newPage();
    }),
  )) as [Page, Page];

  await openFolder(mine, [camera]);
  await connectAndSync(mine);
  const path = `Fade/shoot/${camera.name}`;
  expect(drive.files.get(path)?.equals(camera.bytes)).toBe(true);
  expect([...drive.files.keys()]).toEqual([path]);

  await press(mine, "Exposure", "ArrowRight", 5);
  const edits = `${path}.fade.json`;
  await expect
    .poll(() => drive.files.has(edits), { timeout: 60_000 })
    .toBe(true);
  const value = await slider(mine, "Exposure").getAttribute("aria-valuenow");
  expect(value).not.toBe("0");

  await openFolder(theirs, [camera]);
  await connectAndSync(theirs);
  await expect(slider(theirs, "Exposure")).toHaveAttribute(
    "aria-valuenow",
    value!,
  );
  await press(theirs, "Contrast", "ArrowRight", 5);
  await expect(versions(theirs)).toHaveCount(3);

  // It looks for what others did every half a minute.
  await expect(versions(mine)).toHaveCount(3, { timeout: 60_000 });
  // It came as a step of its own, and what is chosen here stays so.
  await mine
    .getByRole("list", { name: "Graph" })
    .getByRole("button", { name: "Contrast", exact: true })
    .click();
  await expect(slider(mine, "Contrast")).not.toHaveAttribute(
    "aria-valuenow",
    "0",
  );
  await expect(photo(mine, camera.name)).toBeVisible();
  await Promise.all(contexts.map((context) => context.close()));
});

test("nothing is uploaded before a folder is turned on", async ({
  context,
  page,
}) => {
  const drive = new FakeDrive();
  await drive.serve(context);
  let asked = 0;
  context.on("request", (request) => {
    if (request.url().includes("/api/drive/")) asked++;
  });
  await openFolder(page, [camera]);
  await enterDetails(page);
  const sync = page.getByRole("switch", { name: "Sync this project" });
  await expect(sync).toHaveCount(0);
  expect(asked).toBe(0);

  await connect(page);
  await leaveSettings(page);
  await enterDetails(page);
  await expect(sync).not.toBeChecked();
  await page.getByRole("button", { name: "Add photos" }).click();
  await page.getByRole("button", { name: "Choose from drive" }).click();
  const drives = page.getByRole("dialog", { name: "Choose from drive" });
  await expect(drives).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(drives).toBeHidden();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await enter(page, "Color");
  await press(page, "Exposure", "ArrowRight", 5);
  await expect(versions(page)).toHaveCount(2);
  await page.waitForTimeout(2000);
  expect(drive.files.size).toBe(0);
});

test("someone without a drive is told, and led to Transfert", async ({
  context,
  page,
}) => {
  const drive = new FakeDrive();
  drive.isOpen = false;
  await drive.serve(context);
  await openFolder(page, [camera]);
  await connect(page);
  await expect(page.getByText("could not open a drive")).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Open Transfert to sign in" }),
  ).toHaveAttribute("href", "http://localhost:5173/drive");
  await leaveSettings(page);
  await enterDetails(page);
  await expect(
    page.getByRole("switch", { name: "Sync this project" }),
  ).toHaveCount(0);
});
