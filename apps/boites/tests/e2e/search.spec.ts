import { expect, test } from "@playwright/test";
import { add, newFiles, newNames } from "../testings/new-files";
import {
  act,
  filesIn,
  goBackToTop,
  makeFolder,
  openFiles,
  openFolder,
  signInWithRoom,
} from "../testings/people";

test("a file is found from anywhere, and opens where it is", async ({
  context,
  page,
  baseURL,
}) => {
  await signInWithRoom(context, baseURL);
  await openFiles(page);
  const files = await newFiles(2);
  const [file, other] = files;
  if (!file || !other) throw new Error("There are too few files.");
  const [outer = "", inner = "", last = ""] = await newNames(3);
  await makeFolder(page, outer);
  await openFolder(page, outer);
  await makeFolder(page, inner);
  await openFolder(page, inner);
  await add(page, files);
  await expect(filesIn(page)).toHaveCount(2);
  await expect(page.getByText("Waiting to be sent")).toHaveCount(0);
  await page.goBack();
  await goBackToTop(page);

  const field = page.getByLabel("Search your files");
  const found = page.getByRole("list", { name: "Found" }).getByRole("listitem");
  await field.fill(file.name.toUpperCase());
  await expect(found).toHaveCount(1);
  await expect(found).toContainText(`Your files / ${outer} / ${inner}`);
  await expect(page).toHaveURL(/find=/);
  await found.getByRole("link", { name: file.name }).click();
  await expect(
    page.getByRole("dialog").getByText(file.text, { exact: true }),
  ).toBeVisible();
  // Closed, it leaves people where the file is.
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: inner })).toBeVisible();
  await expect(field).toHaveValue("");
  await act(page, file.name, "Move to the bin");
  await expect(filesIn(page)).toHaveCount(1);
  await page.goBack();
  await expect(field).toHaveValue(file.name.toUpperCase());
  await expect(
    page.getByText(`Nothing is called “${file.name.toUpperCase()}”`),
  ).toBeVisible();

  await field.fill(outer);
  await found.getByRole("link", { name: outer }).click();
  await expect(page.getByRole("heading", { name: outer })).toBeVisible();
  // What was changed since is found under its new name only.
  await act(page, inner, "Rename");
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Name", { exact: true }).fill(last);
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toHaveCount(0);
  await field.fill(other.name);
  await expect(found).toContainText(`Your files / ${outer} / ${last}`);
  await field.fill("");
  await expect(page.getByRole("link", { name: last })).toBeVisible();
});

test("files show as a list or as pictures, as they did last time", async ({
  context,
  page,
  baseURL,
}) => {
  await signInWithRoom(context, baseURL);
  await openFiles(page);
  const files = await newFiles(2);
  const [file] = files;
  if (!file) throw new Error("There is no file.");
  await add(page, files);
  await expect(filesIn(page)).toHaveCount(2);
  const year = String(new Date().getFullYear());
  await expect(filesIn(page).first()).not.toContainText(year);
  await page.getByRole("button", { name: "Show as a list" }).click();
  await expect(filesIn(page).first()).toContainText(year);
  await page.reload();
  await expect(filesIn(page).first()).toContainText(year);
  await page
    .getByRole("button", { name: `Preview ${file.name}`, exact: true })
    .click();
  await expect(
    page.getByRole("dialog").getByText(file.text, { exact: true }),
  ).toBeVisible();
  await page.goBack();
  await page.getByRole("button", { name: "Show as pictures" }).click();
  await expect(filesIn(page).first()).not.toContainText(year);
});
