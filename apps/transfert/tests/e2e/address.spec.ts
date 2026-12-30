import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import { phone } from "@shikanime-studio/config/phone-page";
import { checkAddress, DriveOwner, openDrive, signIn } from "./people";
import {
  field,
  openSending,
  sendAsSomeoneNew,
  smallFiles,
  words,
} from "./sending";

/** What is open over a page is in its address. */

test.use(phone());

test("what is done with a link is still open after a refresh, and going back closes it", async ({
  page,
}) => {
  const name = await generated("The name", words);
  const files = await generated("The files", smallFiles(1, 1));
  const link = await sendAsSomeoneNew(page, files, { title: name });
  const id = link.split("/").at(-1) ?? "";
  await openSending(page);

  for (const [button, title, param] of [
    [`Change ${name}`, "Change link", "change"],
    [`Email the link to ${name}`, "Email link", "email"],
  ] as const) {
    await page.getByRole("button", { name: button }).click();
    const dialog = page.getByRole("dialog", { name: title });
    await expect(dialog).toBeVisible();
    await expect(page).toHaveURL(`/?${param}=${id}`);
    await page.reload();
    await expect(dialog).toBeVisible();
    await page.goBack();
    await expect(dialog).toHaveCount(0);
    await expect(page).toHaveURL("/");
  }
});

test("asking for files is still open after a refresh, and going back closes it", async ({
  page,
}) => {
  await signIn(page);
  await openSending(page);
  await page.getByRole("button", { name: "Ask for files" }).click();
  await expect(page).toHaveURL("/?new=request");
  await page.reload();
  await expect(field(page, "What for")).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page).toHaveURL("/");
});

test("naming a folder is still open after a refresh, and going back closes it", async ({
  page,
}) => {
  await signIn(page, DriveOwner);
  checkAddress(DriveOwner);
  await openDrive(page, "Your files");
  await page.getByRole("button", { name: "New folder" }).click();
  await expect(page).toHaveURL("/drive?new=folder");
  await page.reload();
  await expect(page.getByLabel("Name", { exact: true })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page).toHaveURL("/drive");
});
