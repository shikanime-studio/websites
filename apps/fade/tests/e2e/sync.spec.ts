import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import * as fc from "fast-check";
import { answerForAccounts } from "./accounts";
import { accessCalls, FakeDrive } from "./drive";
import {
  enter,
  enterLibrary,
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
  await page
    .getByRole("button", { name: "Connect drive", exact: true })
    .click();
}

async function connectAndSync(page: Page) {
  await connect(page);
  await expect(
    page.getByRole("button", { name: "Disconnect drive" }),
  ).toBeVisible();
  await leaveSettings(page);
  await enterLibrary(page, "Drive");
  await page.getByRole("switch", { name: "Sync this project" }).click();
  await expect(page.getByText("Everything is synced")).toBeVisible();
  await enter(page, "Color");
}

test("an export goes to Boites, which is connected at that press", async ({
  context,
  page,
}) => {
  const drive = new FakeDrive();
  await drive.serve(context);
  await openFolder(page, [camera]);
  await enter(page, "Export");
  const save = page.getByRole("button", { name: "Boites", exact: true });
  const result = page.getByRole("status", { name: "Drive result" });
  drive.isOpen = false;
  const asking = page.waitForEvent("popup");
  await save.click();
  // They change their mind, and come back.
  await (await asking).close();
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await expect(result).toContainText("Boites is not connected");
  expect(drive.files.size).toBe(0);
  drive.isOpen = true;
  await save.click();
  await expect(result).toHaveText("Saved 1 photo in the drive, under Exports.");
  expect([...drive.files.keys()]).toEqual(["Fade/Exports/_DSC0385.jpg"]);
});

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
  // It came into the step that is chosen here.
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
    if (/\/rpc\/boites|:3108/.test(request.url())) asked++;
  });
  await openFolder(page, [camera]);
  await enter(page, "Library");
  const sync = page.getByRole("switch", { name: "Sync this project" });
  await expect(sync).toHaveCount(0);
  expect(asked).toBe(0);

  await connect(page);
  // They may leave before it is connected.
  await leaveSettings(page);
  await enterLibrary(page, "Drive");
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

test("who does not allow it is told, and led to Boites", async ({
  context,
  page,
}) => {
  const drive = new FakeDrive();
  drive.isOpen = false;
  await drive.serve(context);
  await openFolder(page, [camera]);
  const asking = page.waitForEvent("popup");
  await connect(page);
  // They change their mind, and come back.
  await (await asking).close();
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await expect(page.getByText("Boites is not connected")).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Open Boites to choose" }),
  ).toHaveAttribute("href", "http://localhost:3108");
  await leaveSettings(page);
  await enter(page, "Library");
  await expect(
    page.getByRole("switch", { name: "Sync this project" }),
  ).toHaveCount(0);
});

test("someone signed out allows Boites in a window, and stays here", async ({
  context,
  page,
}) => {
  const [sub] = await fc.sample(fc.uuid(), { numRuns: 1 });
  const person = {
    ...{ sub: sub!, name: "Aiko", email_verified: true },
    email: `${sub}@example.com`,
  };
  const accounts = await answerForAccounts(person);
  try {
    // Fade's own server says who it is, and only Boites is the test's.
    await new FakeDrive().serve(context);
    await context.unroute(accessCalls);
    await openFolder(page, [camera]);
    const asking = page.waitForEvent("popup");
    await connect(page);
    const asked = await asking;
    await expect(
      page.getByRole("button", { name: "Disconnect drive" }),
    ).toBeVisible();
    await expect.poll(() => asked.isClosed()).toBe(true);
    expect(
      await page.evaluate(() =>
        localStorage.getItem("fade-drive-owner-boites"),
      ),
    ).toBe(sub);
    await leaveSettings(page);
    await expect(photo(page, camera.name)).toBeVisible();
  } finally {
    accounts.close();
  }
});

test("a drive from before still has its files, and Boites is offered", async ({
  context,
  page,
}) => {
  const [before, now] = [new FakeDrive(), new FakeDrive()];
  await before.serveInTransfert(context);
  await now.serve(context);
  await page.addInitScript(() => {
    if (localStorage.getItem("fade-drive-kind") !== null) return;
    localStorage.setItem("fade-drive-kind", `"studio"`);
    localStorage.setItem("fade-drive-owner", "someone");
  });
  await openFolder(page, [camera]);
  await enterLibrary(page, "Drive");
  await page.getByRole("switch", { name: "Sync this project" }).click();
  await expect(page.getByText("Everything is synced")).toBeVisible();
  const path = `Fade/shoot/${camera.name}`;
  expect(before.files.has(path)).toBe(true);

  // An export waits for that drive while they connect the other one.
  await enter(page, "Export");
  const save = page.getByRole("button", { name: "Transfert", exact: true });
  const result = page.getByRole("status", { name: "Drive result" });
  const exports = () =>
    [...before.files.keys()].filter((name) => name.includes("/Exports/"));
  await save.click();
  await expect(result).toContainText("Saved 1 photo in the drive");
  before.isReachable = false;
  await save.click();
  await expect(result).toContainText("Kept 1 photo in this browser");
  expect(exports()).toHaveLength(1);
  await page.keyboard.press("Escape");
  await connect(page);
  // What is offered is the one that is not connected.
  await expect(
    page.getByRole("button", { name: "Connect drive", exact: true }),
  ).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Drive" })).toContainText(
    "Boites",
  );
  before.isReachable = true;
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  await expect.poll(() => exports().length).toBe(2);
  expect(now.files.size).toBe(0);
});
