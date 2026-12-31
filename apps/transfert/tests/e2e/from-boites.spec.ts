import { Buffer } from "node:buffer";
import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import { FakeBoites } from "../testings/boites";
import { signIn } from "../testings/people";
import { getLink, openSending, ready, smallFiles } from "../testings/sending";

/** Files that someone keeps in Boites are sent as those of their device. */

test("files from several folders of Boites go behind one link", async ({
  page,
  context,
}) => {
  const [first, second, third] = await generated("files", smallFiles(3, 3));
  const boites = new FakeBoites({
    [first!.name]: Buffer.from(first!.name),
    [`Photos/${second!.name}`]: Buffer.from(second!.name),
    [`Photos/${third!.name}`]: Buffer.from(third!.name),
  });
  await boites.serve(context);
  await signIn(page);
  await openSending(page);

  await page.getByRole("button", { name: "Choose from Boites" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("checkbox", { name: first!.name }).check();
  await dialog.getByRole("button", { name: "Photos" }).click();
  await dialog.getByRole("checkbox", { name: second!.name }).check();
  await expect(dialog.getByText("Photos", { exact: true })).toBeVisible();
  // It is still that folder after a refresh, and only one step from the page.
  await page.reload();
  await dialog.getByRole("checkbox", { name: second!.name }).check();
  await dialog.getByRole("button", { name: "Up one folder" }).click();
  await dialog.getByRole("checkbox", { name: first!.name }).check();
  await dialog.getByRole("button", { name: /^Add 2 files/ }).click();

  await expect(dialog).toBeHidden();
  await expect(page.getByText(/^2 files · /)).toBeVisible();
  await getLink(page).click();
  await expect(ready(page)).toBeVisible();
  const link = await page
    .getByText(/\/t\/[a-z0-9]+$/)
    .first()
    .textContent();
  await page.goto(new URL(link!).pathname);
  for (const { name } of [first!, second!]) {
    await expect(page.getByText(name).first()).toBeVisible();
  }
});

test("who did not allow it yet is asked to", async ({ page, context }) => {
  const [file] = await generated("file", smallFiles(1, 1));
  const boites = new FakeBoites({ [file!.name]: Buffer.from(file!.name) });
  boites.isAllowed = false;
  await boites.serve(context);
  await signIn(page);
  await openSending(page);
  await page.getByRole("button", { name: "Choose from Boites" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("alert")).toContainText("your permission");

  const opened = context.waitForEvent("page");
  await dialog.getByRole("button", { name: "Connect Boites" }).click();
  // The window finds that it is allowed by now, and closes by itself.
  boites.isAllowed = true;
  await opened;
  await expect(
    dialog.getByRole("checkbox", { name: file!.name }),
  ).toBeVisible();
});
