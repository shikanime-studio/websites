import { Buffer } from "node:buffer";
import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { GoogleToken, startGoogle } from "./google";
import { connectGoogle, openDrive, signIn } from "./people";

/** Files in someone's own Google Drive, on the phone that most people use. */

test.use({ viewport: { width: 390, height: 844 } });

test("someone keeps their files in their own Google Drive", async ({
  page,
}) => {
  const { google, stop } = await startGoogle();
  const email = `${randomUUID()}@example.com`;
  await signIn(page, email);
  await openDrive(page, "Choose where to keep your files");

  // Google is asked for the files that this app makes, and for no others.
  let asked = new URL("https://accounts.google.com");
  await page.route("https://accounts.google.com/**", (route) => {
    asked = new URL(route.request().url());
    return route.fulfill({
      status: 302,
      headers: {
        location: `${new URL(page.url()).origin}/drive?google=refused`,
      },
    });
  });
  await page.getByRole("button", { name: "Connect Google Drive" }).click();
  await expect(page.getByText("Google Drive was not connected")).toBeVisible();
  const scopes = (asked.searchParams.get("scope") ?? "")
    .split(" ")
    .filter((scope) => scope.includes("/auth/drive"));
  expect(scopes).toEqual(["https://www.googleapis.com/auth/drive.file"]);
  expect(asked.searchParams.get("access_type")).toBe("offline");

  connectGoogle(email, GoogleToken);
  await openDrive(page, "Your files");
  await page.getByLabel("Files to add").setInputFiles({
    name: "note.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("hello"),
  });
  await page.getByRole("button", { name: "Preview note.txt" }).click();
  await expect(page.getByText("hello")).toBeVisible();
  await page.goBack();
  // It is on the device first, and on its way from there.
  await expect
    .poll(() => google.paths())
    .toEqual(["/Transfert", "/Transfert/note.txt=hello"]);

  await page.goto("/settings?section=storage");
  await expect(
    page.getByText("New files go to your Google Drive."),
  ).toBeVisible();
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
  await openDrive(page, "Choose where to keep your files");
  // They are still where their owner has them.
  expect(google.names()).toContain("note.txt");
  stop();
});
