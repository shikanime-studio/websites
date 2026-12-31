import { expect, test } from "@playwright/test";
import { startGoogle } from "../testings/google";
import { add, newFiles } from "../testings/new-files";
import {
  connectGoogle,
  filesIn,
  openFiles,
  openStorage,
  signIn,
  signInWithRoom,
} from "../testings/people";

/** Files in someone's own Google Drive, on the phone that most people use. */

// They go through many pages, and the first ones have them built.
test.describe.configure({ timeout: 90_000 });
test.use({ viewport: { width: 390, height: 844 } });

test("someone without room keeps their files in their own Google Drive", async ({
  context,
  page,
  baseURL,
}) => {
  const { google, stop } = await startGoogle();
  const someone = await signIn(context, baseURL);
  await openFiles(page, "There is no room for your files yet");
  await page.getByRole("link", { name: "Choose where to keep files" }).click();
  await expect(page).toHaveURL(/section=storage/);
  await openStorage(page, "You have no place for new files yet.");

  // Google is asked for the files that this app makes, and for no others.
  let asked = new URL("https://accounts.google.com");
  await page.route("https://accounts.google.com/**", (route) => {
    asked = new URL(route.request().url());
    const location = `${new URL(page.url()).origin}/settings?section=storage&google=refused`;
    return route.fulfill({ status: 302, headers: { location } });
  });
  await page.getByRole("button", { name: "Connect Google Drive" }).click();
  await expect(page.getByText("Google Drive was not connected")).toBeVisible();
  const scopes = (asked.searchParams.get("scope") ?? "")
    .split(" ")
    .filter((scope) => scope.includes("/auth/drive"));
  expect(scopes).toEqual(["https://www.googleapis.com/auth/drive.file"]);
  expect(asked.searchParams.get("access_type")).toBe("offline");

  await connectGoogle(someone);
  await openFiles(page);
  const files = await newFiles(1);
  const [file] = files;
  if (!file) throw new Error("There is no file.");
  await add(page, files);
  await expect(filesIn(page)).toHaveCount(1);
  await expect(page.getByText("Waiting to be sent")).toHaveCount(0);
  expect(google.paths()).toEqual([
    "/Boites",
    `/Boites/${file.name}=${file.text}`,
  ]);
  await page.reload();
  await page.getByRole("button", { name: `Preview ${file.name}` }).click();
  await expect(
    page.getByRole("dialog").getByText(file.text, { exact: true }),
  ).toBeVisible();

  await openStorage(page, "New files go to your Google Drive.");
  const width = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(width).toBeLessThanOrEqual(390);
  await page.getByRole("button", { name: "Disconnect" }).click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Disconnect" })
    .click();
  await expect(
    page.getByRole("button", { name: "Connect Google Drive" }),
  ).toBeVisible();
  // They are still where their owner has them.
  expect(google.names()).toContain(file.name);
  stop();
});

test("who has room too can say where new files go", async ({
  context,
  page,
  baseURL,
}) => {
  const someone = await signInWithRoom(context, baseURL);
  // As when they took the permission back at Google.
  await connectGoogle(someone, "taken back");
  await openStorage(page, "Your Google Drive did not let Boites in.");
  await page.getByRole("button", { name: "Use the studio's storage" }).click();
  await expect(
    page.getByText("New files go to the studio's storage."),
  ).toBeVisible();
  await openFiles(page);
  await add(page, await newFiles(1));
  await expect(filesIn(page)).toHaveCount(1);
  await expect(page.getByText("Waiting to be sent")).toHaveCount(0);
});
