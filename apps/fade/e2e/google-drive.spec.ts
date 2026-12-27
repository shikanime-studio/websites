import type { BrowserContext } from "@playwright/test";
import type { GoogleServer } from "@shikanime-studio/vfs/google-fixture";
import { Buffer } from "node:buffer";
import { expect, test } from "@playwright/test";
import { makeGoogleServer } from "@shikanime-studio/vfs/google-fixture";
import {
  createProject,
  enter,
  fixture,
  leaveSettings,
  openFolder,
  openSettings,
  photo,
  press,
  slider,
} from "./folder";

/** Someone's Google Drive in place of the studio's. */

const camera = fixture("_DSC0385.JPG");
const edits = `${camera.name}.fade.json`;

/** Google's window, which says yes at once. */
const Script = `window.google = { accounts: { oauth2: {
  initTokenClient: (options) => ({ requestAccessToken: () => options.callback({
    access_token: "token", expires_in: 3600, scope: options.scope,
  }) }),
} } };`;

async function serve(context: BrowserContext, server: GoogleServer) {
  await context.route("https://accounts.google.com/gsi/client", (route) =>
    route.fulfill({ contentType: "text/javascript", body: Script }),
  );
  await context.route("https://www.googleapis.com/**", async (route) => {
    const request = route.request();
    const cors = {
      "access-control-allow-origin": "*",
      "access-control-allow-headers":
        "authorization, content-type, content-range, range, x-upload-content-length",
      "access-control-allow-methods": "GET, POST, PUT, PATCH",
      "access-control-expose-headers": "location, range",
    };
    if (request.method() === "OPTIONS") {
      return route.fulfill({ status: 204, headers: cors });
    }
    const body = request.postDataBuffer();
    const answer = await server.fetch(request.url(), {
      method: request.method(),
      headers: await request
        .allHeaders()
        .then((all) =>
          Object.fromEntries(
            Object.entries(all).filter(([name]) => !name.startsWith(":")),
          ),
        ),
      ...(body && { body: new Uint8Array(body) }),
    });
    return route.fulfill({
      status: answer.status,
      headers: { ...Object.fromEntries(answer.headers), ...cors },
      body: Buffer.from(await answer.arrayBuffer()),
    });
  });
}

test("a folder is synced with Google Drive, and opens from there", async ({
  browser,
}) => {
  test.setTimeout(180_000);
  const server = makeGoogleServer({ pageSize: 100 });
  const [mine, theirs] = [
    await browser.newContext(),
    await browser.newContext(),
  ];
  await serve(mine, server);
  await serve(theirs, server);

  const page = await mine.newPage();
  await openFolder(page, [camera]);
  await openSettings(page);
  await page.getByRole("button", { name: "Connect Google Drive" }).click();
  await expect(page.getByText("Google Drive is connected")).toBeVisible();
  await leaveSettings(page);
  await enter(page, "Library");
  await page.getByRole("switch", { name: "Sync this project" }).click();
  await expect(page.getByText("Everything is synced")).toBeVisible({
    timeout: 20_000,
  });
  expect(server.names()).toEqual(["Fade", camera.name, "shoot"]);
  await enter(page, "Color");
  await press(page, "Exposure", "ArrowRight", 5);
  await expect.poll(() => server.names(), { timeout: 60_000 }).toContain(edits);
  const value = await slider(page, "Exposure").getAttribute("aria-valuenow");

  // The access of Google is lost, as it is after an hour.
  server.refuse = { status: 401, reason: "authError" };
  await enter(page, "Library");
  const again = page.getByRole("button", { name: "Connect again" });
  await expect(again).toBeVisible({ timeout: 60_000 });
  server.refuse = undefined;
  await again.click();
  await expect(page.getByText("Everything is synced")).toBeVisible();
  await expect(again).toBeHidden();

  const other = await theirs.newPage();
  await other.addInitScript(() => {
    localStorage.setItem("fade-drive-kind", `"google"`);
  });
  await other.goto("/projects?new=true");
  await other.getByRole("button", { name: "Choose from drive" }).click();
  const dialog = other.getByRole("dialog", { name: "Choose from drive" });
  await dialog.getByRole("button", { name: "Connect to Google Drive" }).click();
  await dialog.getByRole("button", { name: "Fade" }).click();
  await dialog.getByRole("button", { name: "shoot" }).click();
  await dialog.getByRole("button", { name: "Choose this folder" }).click();
  await createProject(other);
  await expect(photo(other, camera.name)).toBeVisible({ timeout: 20_000 });
  await expect(slider(other, "Exposure")).toHaveAttribute(
    "aria-valuenow",
    value!,
    { timeout: 20_000 },
  );
  await Promise.all([mine.close(), theirs.close()]);
});
