import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import * as fc from "fast-check";
import {
  answerFolder,
  enter,
  fixture,
  openFolder,
  photo,
  press,
  slider,
  startProject,
  toProjects,
  versions,
} from "../testings/folder";

/** Edits that go where the photos go, in the file beside each. */

const shot = fixture("_DSC0385.JPG");
const steps = fc.integer({ min: 1, max: 9 });

/** The bytes of a file of the folder, as another app would read them. */
const onDisk = async (page: Page, name: string) => {
  const bytes = await page.evaluate(async (name) => {
    const root = await navigator.storage.getDirectory();
    const folder = await root.getDirectoryHandle("shoot");
    const handle = await folder.getFileHandle(name).catch(() => null);
    return handle && [...(await (await handle.getFile()).bytes())];
  }, name);
  return new Uint8Array(bytes ?? []);
};
/** The end of the TIFF beside the photo, where its notes are. */
const notesBeside = (page: Page) =>
  page.evaluate(async () => {
    const root = await navigator.storage.getDirectory();
    const folder = await root.getDirectoryHandle("shoot");
    const handle = await folder
      .getFileHandle("_DSC0385.fade.tif")
      .catch(() => null);
    return handle ? (await handle.getFile()).slice(-1e6).text() : "";
  });
/** The projects that the file has edits of. */
const projectsIn = async (page: Page): Promise<readonly string[]> => {
  const [, json = "{}"] =
    /<fade:edits[^>]*>([^<]*)</.exec(await notesBeside(page)) ?? [];
  return Object.keys(JSON.parse(json));
};
/** Drawing the photo takes a while where there is no graphics card. */
const saved = { timeout: 60_000 };

const exposure = (page: Page) =>
  slider(page, "Exposure").getAttribute("aria-valuenow");

async function brighten(page: Page, steps: number) {
  await enter(page, "Color");
  const before = await versions(page).count();
  await press(page, "Exposure", "ArrowRight", steps);
  await expect(versions(page)).toHaveCount(before + 1);
  return exposure(page);
}

/** All that this browser knows, as on a computer that Fade is new to. */
const forgetAll = (page: Page) =>
  page.evaluate(async () => {
    localStorage.clear();
    for (const { name } of await indexedDB.databases()) {
      await new Promise((resolve) => {
        const request = indexedDB.deleteDatabase(name!);
        request.onsuccess = resolve;
        request.onblocked = resolve;
      });
    }
  });

test("a folder that moves to another computer brings its edits", async ({
  page,
}) => {
  await openFolder(page, [shot], "Color");
  const value = await brighten(page, await generated("steps", steps));
  await expect.poll(() => projectsIn(page), saved).toHaveLength(1);
  // The photo itself is as the camera wrote it.
  expect(await onDisk(page, shot.name)).toEqual(new Uint8Array(shot.bytes));

  await forgetAll(page);
  await openFolder(page, [shot], "Color");
  await expect(slider(page, "Exposure")).toHaveAttribute(
    "aria-valuenow",
    value!,
  );
  await expect(versions(page)).toHaveCount(2);
  // It goes on there, as a project of that computer.
  await brighten(page, 1);
  await expect.poll(() => projectsIn(page), saved).toHaveLength(2);
});

test("two projects keep a look each in the same file", async ({ page }) => {
  await openFolder(page, [shot], "Color");
  await brighten(page, await generated("steps", steps));
  await expect.poll(() => projectsIn(page), saved).toHaveLength(1);
  await toProjects(page);
  await answerFolder(page, "shoot", [shot]);
  await page.getByRole("button", { name: "New project" }).click();
  await page.getByRole("button", { name: "Choose a folder" }).click();
  await startProject(page, "Other look");
  await enter(page, "Color");
  await expect(photo(page, shot.name)).toBeVisible();
  await expect(versions(page)).toHaveCount(1);
  await brighten(page, 2);
  await expect.poll(() => projectsIn(page), saved).toHaveLength(2);
});

test("a folder that may not be changed keeps the edits in Fade, until it may", async ({
  page,
}) => {
  await openFolder(page, [shot], "Color");
  await page.evaluate(() => {
    let isAllowed = false;
    const state = async () => (isAllowed ? "granted" : "prompt");
    Object.assign(FileSystemHandle.prototype, {
      queryPermission: state,
      requestPermission: state,
    });
    Object.assign(window, { allow: () => (isAllowed = true) });
  });
  await brighten(page, await generated("steps", steps));
  await page
    .getByRole("banner")
    .getByRole("button", { name: /attention|wrong/i })
    .click();
  const trouble = page.getByRole("dialog", { name: "Needs attention" });
  await expect(trouble).toContainText(
    "What you did to 1 photo is only in Fade",
  );
  expect(await notesBeside(page)).toBe("");
  await page.evaluate("window.allow()");
  await trouble.getByRole("button", { name: "Allow changes" }).click();
  await expect.poll(() => projectsIn(page), saved).toHaveLength(1);
  await expect(trouble).toBeHidden();
});
