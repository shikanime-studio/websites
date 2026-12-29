import type { Page } from "@playwright/test";
import type { Buffer } from "node:buffer";
import type { Person } from "./people";
import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import { developmentSite } from "@shikanime-studio/design/ports";
import * as fc from "fast-check";
import { DriveOwner } from "./drive-owner";
import { answer, enterApp, person, pressUntil } from "./people";

/**
 * Photos of a project go from their owner through Transfert to someone who
 * edits them in Fade, and back. Nothing stands in for any of the four apps.
 */

const transfert = developmentSite("transfert");
const fade = developmentSite("fade");
const picture = "_DSC0385.JPG";
const original = readFileSync(
  new URL(`../../../fade/tests/e2e/fixtures/${picture}`, import.meta.url),
);

const files = (page: Page) =>
  page.getByRole("list", { name: "Files" }).getByRole("listitem");

/** Opens the folder of a project from its page in Accounts. */
async function openFolder(who: Person, title: string) {
  const { page } = who;
  await enterApp(who, "transfert");
  await page.goto(`${transfert}/projects`);
  await pressUntil(page.getByRole("button", { name: "Show my projects" }), () =>
    page.waitForURL(/\/consent\?/, { timeout: 15_000 }),
  );
  await answer(page, "Allow");
  await page.waitForURL(`${transfert}/**`);
  await page
    .getByRole("list", { name: "Projects" })
    .getByRole("link", { name: title })
    .click();
  await expect(page.getByRole("heading", { name: title })).toBeVisible();
}

test("photos of a project are edited by someone else in Fade, and come back", async ({
  browser,
}) => {
  test.setTimeout(900_000);
  const title = await generated(
    "The project",
    fc.stringMatching(/^[A-Z][a-z]{5,9} [a-z]{4,9}$/),
  );
  const owner = await person(browser, { email: DriveOwner });
  const email = `editor-${crypto.randomUUID()}@example.com`;
  const editor = await person(browser, { email });
  // Without folders, as on a phone, what Fade saves goes to the project.
  await editor.page.context().addInitScript(() => {
    Reflect.deleteProperty(window, "showDirectoryPicker");
  });

  await test.step("the owner makes a project and invites who edits", async () => {
    const { page } = owner;
    await page.goto("/settings/projects", { waitUntil: "networkidle" });
    await page.getByLabel("Name of the project").fill(title);
    await page.getByRole("button", { name: "Make a project" }).click();
    await expect(page.getByRole("heading", { name: title })).toBeVisible();
    await page.getByLabel("Email address").fill(email);
    await page.getByRole("button", { name: "Invite", exact: true }).click();
    await expect(
      page.getByRole("list", { name: "Invited" }).getByText(email),
    ).toBeVisible();
  });

  await test.step("the owner puts a photo in its folder", async () => {
    await openFolder(owner, title);
    await owner.page.getByLabel("Files to add").setInputFiles({
      name: picture,
      mimeType: "image/jpeg",
      buffer: original,
    });
    await expect(files(owner.page)).toHaveCount(1);
    await expect(owner.page.getByText("Waiting to be sent")).toHaveCount(0);
  });

  await test.step("the editor joins, and opens it in Fade", async () => {
    const { page } = editor;
    await page.goto("/settings/projects", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Join" }).click();
    await openFolder(editor, title);
    await page.getByRole("link", { name: "Open in Fade" }).click();
    await page.waitForURL(`${fade}/**`);
    await expect(page.locator(`canvas[aria-label="${picture}"]`)).toBeVisible({
      timeout: 180_000,
    });
  });

  await test.step("the editor makes it brighter, and sends it", async () => {
    const { page } = editor;
    await page
      .getByRole("banner")
      .getByRole("link", { name: "Edit", exact: true })
      .click();
    const exposure = page.getByRole("slider", {
      name: "Exposure",
      exact: true,
    });
    if (!(await exposure.isVisible())) {
      await page
        .getByRole("group", { name: "Color", exact: true })
        .getByRole("button", { name: "Color", exact: true })
        .first()
        .click();
    }
    await exposure.press("End");
    await page
      .getByRole("banner")
      .getByRole("button", { name: "Export" })
      .click();
    await expect(page.getByText(`Goes to ${title}`)).toBeVisible();
    await page.getByRole("button", { name: "Send to the project" }).click();
    await expect(
      page.getByRole("status", { name: "Project result" }),
    ).toContainText("Sent", { timeout: 180_000 });
  });

  await test.step("the owner finds it apart, and the photo as it was", async () => {
    const { page } = owner;
    await page.reload();
    await expect(files(page)).toHaveCount(1);
    await page.getByRole("link", { name: "Finished" }).click();
    await expect(files(page)).toHaveCount(1);
    const name = "_DSC0385.jpg";
    const saving = page.waitForEvent("download");
    await page.getByRole("button", { name: `Actions for ${name}` }).click();
    await page.getByRole("menuitem", { name: "Download" }).click();
    const finished = readFileSync(await (await saving).path());
    expect(finished.subarray(0, 2).toString("hex")).toBe("ffd8");

    /** How bright a JPEG is, from 0 to 255. */
    const brightness = (bytes: Buffer) =>
      page.evaluate(async (base64) => {
        const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
        const image = await createImageBitmap(new Blob([bytes]));
        const context = new OffscreenCanvas(32, 32).getContext("2d")!;
        context.drawImage(image, 0, 0, 32, 32);
        const { data } = context.getImageData(0, 0, 32, 32);
        return data.reduce((sum, value) => sum + value, 0) / data.length;
      }, bytes.toString("base64"));
    expect(await brightness(finished)).toBeGreaterThan(
      (await brightness(original)) + 10,
    );
  });
});
