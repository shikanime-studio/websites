import { Buffer } from "node:buffer";
import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { add, newFiles, newNames } from "../testings/new-files";
import {
  act,
  filesIn,
  goBackToTop,
  makeFolder,
  openFiles,
  openFolder,
  run,
  said,
  signIn,
  signInWithRoom,
} from "../testings/people";

/** Folders and files, against the real server, database and bucket. */

test("who is not signed in reads what Boites is, and how to begin", async ({
  page,
}) => {
  await openFiles(page, "Your files, on every device");
  const pages = page.getByRole("banner").getByRole("navigation");
  // It is greyed, not gone.
  await expect(pages.getByText("Bin", { exact: true })).toBeVisible();
  await expect(pages.getByRole("link", { name: "Bin" })).toBeDisabled();
});

test("who has no room is told so", async ({ context, page, baseURL }) => {
  await signIn(context, baseURL);
  await openFiles(page, "There is no room for your files yet");
});

test.describe("with room", () => {
  test.beforeEach(async ({ context, page, baseURL }) => {
    await signInWithRoom(context, baseURL);
    await openFiles(page);
  });

  test("files are added, looked at and saved again", async ({ page }) => {
    const files = await newFiles(3);
    const [first] = files;
    if (!first) throw new Error("There is no file.");
    await expect(page.getByText("Nothing here yet")).toBeVisible();
    await add(page, files);
    await expect(filesIn(page)).toHaveCount(3);
    // The same again is another file, not a replacement.
    await add(page, [first]);
    await expect(filesIn(page)).toHaveCount(4);
    await expect(page.getByText("Waiting to be sent")).toHaveCount(0);

    await page.reload();
    await expect(filesIn(page)).toHaveCount(4);
    await page
      .getByRole("button", { name: `Preview ${first.name}`, exact: true })
      .click();
    await expect(
      page.getByRole("dialog").getByText(first.text, { exact: true }),
    ).toBeVisible();
    await page.goBack();
    await expect(page.getByRole("dialog")).toHaveCount(0);

    const download = page.waitForEvent("download");
    await act(page, first.name, "Download");
    const saved = await download;
    expect(saved.suggestedFilename()).toBe(first.name);
    expect(readFileSync(await saved.path())).toEqual(first.buffer);
  });

  test("a page that someone keeps is shown as text, and never runs", async ({
    page,
  }) => {
    const script = "<script>document.title = 'taken over'</script>";
    await page.getByLabel("Files to add").setInputFiles({
      name: "page.html",
      mimeType: "text/html",
      buffer: Buffer.from(script),
    });
    await expect(filesIn(page)).toHaveCount(1);
    await expect(page.getByText("Waiting to be sent")).toHaveCount(0);
    const answer = page.waitForResponse(/\/api\/files\/.*preview/);
    await page.getByRole("button", { name: "Preview page.html" }).click();
    await answer;
    await expect(page.getByRole("dialog").getByText(script)).toBeVisible();
    await expect(page).not.toHaveTitle("taken over");
  });

  test("a name that is taken or can't be is refused, and can be corrected", async ({
    page,
  }) => {
    const [taken = "", other = "", free = ""] = await newNames(3);
    await makeFolder(page, taken);
    await makeFolder(page, other);
    await act(page, other, "Rename");
    const dialog = page.getByRole("dialog");
    const name = dialog.getByLabel("Name", { exact: true });
    await expect(name).toHaveValue(other);
    const save = dialog.getByRole("button", { name: "Save" });
    await expect(save).toBeDisabled();
    await name.fill(taken);
    await save.click();
    await expect(
      said(page, `There is already something called “${taken}”.`),
    ).toBeVisible();
    await name.fill("not/a name");
    await save.click();
    await expect(
      said(page, "“not/a name” can't be a name. Try another one."),
    ).toBeVisible();
    await name.fill(free);
    await save.click();
    await expect(dialog).toHaveCount(0);
    await expect(page.getByRole("link", { name: free })).toBeVisible();
    await expect(page.getByRole("link", { name: other })).toHaveCount(0);
  });

  test("a file goes to a folder in another, and back up", async ({ page }) => {
    const files = await newFiles(1);
    const [file] = files;
    if (!file) throw new Error("There is no file.");
    const [outer = "", inner = ""] = await newNames(2);
    await makeFolder(page, outer);
    await openFolder(page, outer);
    await makeFolder(page, inner);
    await goBackToTop(page);
    await add(page, files);
    await expect(filesIn(page)).toHaveCount(1);
    await expect(page.getByText("Waiting to be sent")).toHaveCount(0);

    await act(page, file.name, "Move to");
    const dialog = page.getByRole("dialog");
    // It is there already.
    const here = dialog.getByRole("button", { name: "Move here" });
    await expect(here).toBeDisabled();
    await dialog.getByRole("button", { name: outer }).click();
    await dialog.getByRole("button", { name: inner }).click();
    await expect(dialog.getByText("No folders in here.")).toBeVisible();
    await here.click();
    await expect(dialog).toHaveCount(0);
    await expect(said(page, `${file.name} is now in ${inner}.`)).toBeVisible();
    await expect(filesIn(page)).toHaveCount(0);

    await openFolder(page, outer);
    await openFolder(page, inner);
    await expect(filesIn(page)).toContainText(file.name);
    await act(page, file.name, "Move to");
    await dialog.getByRole("button", { name: `Up to ${outer}` }).click();
    await here.click();
    await expect(filesIn(page)).toHaveCount(0);
    const way = page.getByRole("navigation", { name: "Where this page is" });
    await expect(way.getByRole("listitem")).toHaveText([
      "Your files",
      outer,
      inner,
    ]);
    await way.getByRole("link", { name: outer }).click();
    await expect(filesIn(page)).toContainText(file.name);
    // A folder is not offered as a place for itself.
    await act(page, inner, "Move to");
    await expect(dialog.getByText("No folders in here.")).toBeVisible();
  });

  test("what was deleted comes back from the bin, or goes for good", async ({
    page,
  }) => {
    const files = await newFiles(1);
    const [file] = files;
    if (!file) throw new Error("There is no file.");
    const [folder = "", other = ""] = await newNames(2);
    await makeFolder(page, folder);
    await makeFolder(page, other);
    await openFolder(page, folder);
    await add(page, files);
    await expect(filesIn(page)).toHaveCount(1);
    await expect(page.getByText("Waiting to be sent")).toHaveCount(0);
    await goBackToTop(page);
    for (const name of [folder, other]) {
      await act(page, name, "Move to the bin");
      await expect(said(page, `${name} is in the bin.`)).toBeVisible();
      await expect(page.getByRole("link", { name, exact: true })).toHaveCount(
        0,
      );
    }

    await page.getByRole("link", { name: "Bin", exact: true }).first().click();
    const deleted = page
      .getByRole("list", { name: "In the bin" })
      .getByRole("listitem");
    // The last first, and a folder counts once with all it holds.
    await expect(deleted).toContainText([other, folder]);
    await expect(deleted).toHaveCount(2);
    await expect(deleted.first()).toContainText("30 days left");
    await page.getByRole("button", { name: `Put ${folder} back` }).click();
    await expect(said(page, `${folder} is back.`)).toBeVisible();
    await expect(deleted).toHaveCount(1);
    await page
      .getByRole("button", { name: `Delete ${other} for good` })
      .click();
    await page
      .getByRole("alertdialog")
      .getByRole("button", { name: "Delete for good" })
      .click();
    await expect(page.getByText("The bin is empty")).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Empty the bin" }),
    ).toBeDisabled();

    await page
      .getByRole("banner")
      .getByRole("link", { name: "Files", exact: true })
      .click();
    await openFolder(page, folder);
    await expect(filesIn(page)).toContainText(file.name);
    await act(page, file.name, "Move to the bin");
    await expect(filesIn(page)).toHaveCount(0);
    await page.getByRole("link", { name: "Bin", exact: true }).first().click();
    await expect(deleted).toHaveCount(1);
    await page.getByRole("button", { name: "Empty the bin" }).click();
    await page
      .getByRole("alertdialog")
      .getByRole("button", { name: "Empty the bin" })
      .click();
    await expect(page.getByText("The bin is empty")).toBeVisible();
  });
});

test("nobody else gets a file by its address", async ({
  browser,
  context,
  page,
  baseURL,
}) => {
  const files = await newFiles(1);
  await signInWithRoom(context, baseURL);
  await openFiles(page);
  await add(page, files);
  await expect(filesIn(page)).toHaveCount(1);
  await expect(page.getByText("Waiting to be sent")).toHaveCount(0);
  const asked = page.waitForRequest(/\/api\/files\//);
  const download = page.waitForEvent("download");
  await act(page, files[0]?.name ?? "", "Download");
  await download;
  const address = (await asked).url();
  expect((await context.request.get(address)).status()).toBe(200);

  const other = await browser.newContext();
  expect((await other.request.get(address)).status()).toBe(403);
  await signInWithRoom(other, baseURL);
  expect((await other.request.get(address)).status()).toBe(404);
  // Nor does another site, with the cookie of who is signed in here.
  const answer = await context.request.post("/rpc", {
    headers: { origin: "https://example.com" },
    data: Buffer.from("anything"),
  });
  expect(answer.ok()).toBe(false);
  await other.close();
});

test("who loses their room still has their files", async ({
  context,
  page,
  baseURL,
}) => {
  const [first, second] = [await newFiles(1), await newFiles(1)];
  const { person } = await signInWithRoom(context, baseURL);
  await openFiles(page);
  await add(page, first);
  await expect(filesIn(page)).toHaveCount(1);
  await expect(page.getByText("Waiting to be sent")).toHaveCount(0);
  await run(`update person set storage_since = null where id = '${person}';`);
  await page.reload();
  await expect(filesIn(page)).toHaveCount(1);
  await add(page, second);
  await expect(
    page.getByRole("region", { name: "Not in Boites yet" }),
  ).toBeVisible();
  const download = page.waitForEvent("download");
  await act(page, first[0]?.name ?? "", "Download");
  expect((await download).suggestedFilename()).toBe(first[0]?.name);
});
