import { expect, test } from "@playwright/test";
import { shoot } from "@shikanime-studio/config/pictures";
import {
  filesIn,
  makeFolder,
  openFiles,
  signInWithRoom,
} from "../testings/people";

/** Every picture of the news of Boites, each taken from Boites itself. */

const News = new URL("../../whats-new/", import.meta.url);

const photos = ["_DSC0385.JPG", "_DSC0455.JPG", "_DSC0466.JPG"].map(
  (name) =>
    new URL(`../../../fade/tests/e2e/fixtures/${name}`, import.meta.url)
      .pathname,
);

test("folders and files", async ({ context, page, baseURL }) => {
  await signInWithRoom(context, baseURL);
  await openFiles(page);
  for (const name of ["Photos in the garden", "Tickets"]) {
    await makeFolder(page, name);
  }
  await page.getByLabel("Files to add").setInputFiles(photos);
  await expect(filesIn(page)).toHaveCount(photos.length);
  await expect(page.getByText("Waiting to be sent")).toHaveCount(0);
  await page.mouse.move(0, 0);
  await shoot(News, page, "files", [page.getByRole("main")]);
});
