import type { Page } from "@playwright/test";
import type { FakePerson } from "./studio";
import { Buffer } from "node:buffer";
import { expect, test } from "@playwright/test";
import * as fc from "fast-check";
import { answerForAccounts } from "./accounts";
import { accessCalls, FakeDrive } from "./drive";
import {
  enter,
  fixture,
  leaveSettings,
  openFolder,
  openSettings,
  photo,
  press,
  versions,
} from "./folder";
import { FakeStudio } from "./studio";

/** A project in Boites, and the drive that exports go to. */

const me: FakePerson = { id: "me", name: "Aiko", email: "aiko@example.com" };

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

const sync = (page: Page) =>
  page.getByRole("switch", { name: "Sync with Boites" });

/** Where one says who is in the project, and whether it is synced. */
async function openShare(page: Page) {
  await enter(page, "Library");
  await page.getByRole("button", { name: "Share", exact: true }).click();
  await expect(page.getByRole("dialog", { name: /^Share/ })).toBeVisible();
}

async function leaveShare(page: Page) {
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
}

/** A photo in the Library. */
const shown = (page: Page, name: string) =>
  page.getByRole("button", { name: `Select ${name}` });

/** What another app does: four stars, in the room behind the notes. */
function rated(tiff: string): string {
  const stars = ' xmlns:xmp="http://ns.adobe.com/xap/1.0/" xmp:Rating="4"';
  return tiff
    .replace("<rdf:Description", `$&${stars}`)
    .replace(`${" ".repeat(stars.length)}<?xpacket end`, "<?xpacket end");
}

/** The box of the only project there is. */
const boxOf = (drive: FakeDrive, studio: FakeStudio) => {
  const [id = ""] = studio.projects.keys();
  return { id, files: () => drive.box(id) };
};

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

test("a synced project has its photos and edits in Boites, both ways", async ({
  context,
  page,
}) => {
  const drive = new FakeDrive();
  const studio = new FakeStudio();
  await drive.serve(context);
  await studio.signIn(context, me);
  await openFolder(page, [camera]);
  await openShare(page);
  await sync(page).click();
  await expect(page.getByText("Everything is synced")).toBeVisible();
  const box = boxOf(drive, studio);
  expect([...box.files().keys()]).toEqual([camera.name]);
  expect(box.files().get(camera.name)?.equals(camera.bytes)).toBe(true);
  await leaveShare(page);

  await enter(page, "Color");
  await press(page, "Exposure", "ArrowRight", 5);
  const beside = "_DSC0385.fade.tif";
  const written = () => box.files().get(beside)?.toString("latin1") ?? "";
  await expect.poll(written, { timeout: 60_000 }).toContain("exposure");

  // Someone rates it elsewhere, and adds a photo.
  drive.replace(
    `box ${box.id}/${beside}`,
    Buffer.from(rated(written()), "latin1"),
  );
  const other = fixture("_DSC0455.JPG");
  drive.put(other.name, Buffer.from(other.bytes), box.id);
  await press(page, "Contrast", "ArrowRight", 5);
  await enter(page, "Library");
  await expect(shown(page, other.name)).toBeVisible({ timeout: 60_000 });
  await expect(shown(page, camera.name)).toHaveAccessibleDescription("4 stars");
  await expect.poll(written).toContain("contrast");

  // It is as it was after a refresh, and nothing is sent twice.
  await page.reload();
  await openShare(page);
  await expect(page.getByText("Everything is synced")).toBeVisible({
    timeout: 60_000,
  });
  expect([...box.files().keys()].sort()).toEqual(
    [camera.name, beside, other.name].sort(),
  );

  // Off, it stays there, and nothing more goes.
  await sync(page).click();
  await expect(sync(page)).not.toBeChecked();
  await leaveShare(page);
  const before = written();
  await enter(page, "Color");
  await press(page, "Exposure", "ArrowRight", 5);
  await page.waitForTimeout(3000);
  expect(written()).toBe(before);
});

test("nothing is uploaded before sync is turned on", async ({
  context,
  page,
}) => {
  const drive = new FakeDrive();
  await drive.serve(context);
  await new FakeStudio().signIn(context, me);
  let asked = 0;
  context.on("request", (request) => {
    if (/\/rpc\/boites|:3108/.test(request.url())) asked++;
  });
  await openFolder(page, [camera]);
  await enter(page, "Library");
  await expect(shown(page, camera.name)).toBeVisible();
  expect(asked).toBe(0);
  await openShare(page);
  await expect(sync(page)).not.toBeChecked();

  await connect(page);
  // They may leave before it is connected.
  await leaveSettings(page);
  await openShare(page);
  await expect(sync(page)).not.toBeChecked();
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
  await new FakeStudio().signIn(context, me);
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

  // Sync asks the same, and stays off.
  await openShare(page);
  const again = page.waitForEvent("popup");
  await sync(page).click();
  await (await again).close();
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await expect(page.getByText("Boites is not connected")).toBeVisible();
  await expect(sync(page)).not.toBeChecked();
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

test("a drive from before still opens, and exports go to Boites", async ({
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
  await enter(page, "Export");
  await expect(
    page.getByRole("button", { name: "Transfert", exact: true }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Boites", exact: true }).click();
  await expect(page.getByRole("status", { name: "Drive result" })).toHaveText(
    "Saved 1 photo in the drive, under Exports.",
  );
  expect([...now.files.keys()]).toEqual(["Fade/Exports/_DSC0385.jpg"]);
  expect(before.files.size).toBe(0);
});
