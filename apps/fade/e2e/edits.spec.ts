import type { Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

const names = ["_DSC0385.JPG", "_DSC0455.JPG"];
const photos = names.map((name) => ({
  name,
  base64: readFileSync(
    new URL(`./fixtures/${name}`, import.meta.url),
  ).toString("base64"),
}));

/** Answer the folder picker with a real directory holding two photos. */
async function openFolder(page: Page) {
  await page.goto("/");
  await page.evaluate(async (files) => {
    const root = await navigator.storage.getDirectory();
    const folder = await root.getDirectoryHandle("shoot", { create: true });
    for (const { name, base64 } of files) {
      const handle = await folder.getFileHandle(name, { create: true });
      // Left alone on a reload: the photo is recognised by its date and size.
      if ((await handle.getFile()).size > 0) continue;
      const writable = await handle.createWritable();
      await writable.write(
        Uint8Array.from(atob(base64), (c) => c.charCodeAt(0)),
      );
      await writable.close();
    }
    (window as any).showDirectoryPicker = async () => folder;
  }, photos);
  await page.getByRole("button", { name: "Open Folder" }).click();
  await expect(page.getByRole("list", { name: "Versions" })).toBeVisible({
    timeout: 30000,
  });
}

const versions = (page: Page) =>
  page.getByRole("list", { name: "Versions" }).getByRole("listitem");

async function nudge(page: Page, label: string, key: string, times: number) {
  const slider = page.getByRole("slider", { name: label, exact: true });
  await slider.focus();
  for (let i = 0; i < times; i++) await slider.press(key);
  return slider;
}

test("edits are versioned per photo, forked, and survive a reload", async ({
  page,
}) => {
  test.setTimeout(90000);
  await openFolder(page);
  await expect(versions(page)).toHaveCount(1);
  // The canvas appears with the first frame.
  await expect(page.locator("canvas")).toBeVisible();

  // One burst of changes is one version.
  const exposure = await nudge(page, "Exposure", "ArrowRight", 4);
  await expect(exposure).toHaveAttribute("aria-valuenow", "0.2");
  await expect(versions(page)).toHaveCount(2);
  await expect(versions(page).first()).toContainText("Exposure 0.20");

  // A masked overlay has settings of its own.
  await page.getByRole("button", { name: "Add radial" }).click();
  await expect(exposure).toHaveAttribute("aria-valuenow", "0");
  await nudge(page, "Exposure", "ArrowLeft", 2);
  await expect(versions(page).first()).toContainText("Radial 1");

  // Another photo starts clean.
  await page.getByRole("button", { name: `Select ${names[1]}` }).click();
  await expect(versions(page)).toHaveCount(1);
  await page.getByRole("button", { name: `Select ${names[0]}` }).click();
  await expect(page.getByRole("button", { name: "Hide Radial 1" })).toBeVisible();

  // Going back keeps what came after.
  const before = await versions(page).count();
  await page.getByRole("button", { name: "Original", exact: true }).click();
  await expect(versions(page)).toHaveCount(before + 1);
  await expect(page.getByRole("button", { name: "Hide Radial 1" })).toBeHidden();
  await expect(exposure).toHaveAttribute("aria-valuenow", "0");

  // A fork leaves the first line of edits as it was.
  await page.getByRole("button", { name: "Fork from Exposure 0.20" }).click();
  await expect(exposure).toHaveAttribute("aria-valuenow", "0.2");
  await expect(versions(page)).toHaveCount(2);

  // Reload before the autosave delay has passed.
  await nudge(page, "Exposure", "ArrowRight", 1);
  await openFolder(page);
  await expect(exposure).toHaveAttribute("aria-valuenow", "0.25");
  await expect(versions(page)).toHaveCount(3);
});
