import type { BrowserContext, Page } from "@playwright/test";
import { Buffer } from "node:buffer";
import { expect, test } from "@playwright/test";
import { troubleWith } from "@shikanime-studio/config/attention";
import {
  goOffline,
  someoneNew,
  visit,
} from "@shikanime-studio/config/offline-tests";
import { expectPointed, goTo } from "@shikanime-studio/config/studio-search";
import { limits } from "@shikanime-studio/flags/plans";
import * as fc from "fast-check";
import { change } from "../testings/database";
import { server } from "../testings/offline-server";

interface Chosen {
  name: string;
  mimeType: string;
  buffer: Buffer;
}

/** Other files each time. A failure shows which. */
async function newFiles(): Promise<Chosen[]> {
  const file = fc.record({
    name: fc.stringMatching(/^[a-z]{4,10}\.txt$/),
    text: fc.string({ minLength: 1, unit: "grapheme" }),
  });
  const several = fc.uniqueArray(file, {
    minLength: 2,
    maxLength: 4,
    selector: ({ name }) => name,
  });
  const [files = []] = await fc.sample(several, { numRuns: 1 });
  await test.info().attach("files", { body: JSON.stringify(files) });
  return files.map(({ name, text }) => ({
    name,
    mimeType: "text/plain",
    buffer: Buffer.from(text),
  }));
}

async function choose(page: Page, files: Chosen[]) {
  await page.locator('input[type="file"]').setInputFiles(files);
  await page.getByRole("button", { name: "Get a link" }).click();
}

const waitingIn = (page: Page) =>
  page.getByRole("region", { name: "Not sent yet" });

/** What someone who was given the link gets, in the order it was sent. */
async function received(context: BrowserContext, page: Page, first: string) {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.getByRole("button", { name: `Copy the link to ${first}` }).click();
  const read = () => page.evaluate(() => navigator.clipboard.readText());
  await expect.poll(read).toContain("/t/");
  const id = new URL(await read()).pathname.split("/").pop() ?? "";
  const meta = await context.request.post("/rpc/", {
    data: [
      {
        _tag: "Request",
        id: "1",
        tag: "getTransferMeta",
        payload: { id },
        headers: [],
      },
    ],
  });
  const [{ exit }] = await meta.json();
  const { files }: { files: { id: string; filename: string }[] } = exit.value;
  return Promise.all(
    files.map(async ({ id, filename }) => ({
      name: filename,
      text: await (await context.request.get(`/api/t/${id}`)).text(),
    })),
  );
}

const asReceived = (files: Chosen[]) =>
  files.map(({ name, buffer }) => ({ name, text: buffer.toString() }));

/** How many transfers this device still has the contents of. */
const keptOn = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<number>((resolve, reject) => {
        const opening = indexedDB.open("transfert-waiting");
        opening.onerror = () => reject(opening.error);
        opening.onsuccess = () => {
          const database = opening.result;
          const counting = database
            .transaction("files")
            .objectStore("files")
            .count();
          counting.onsuccess = () => {
            database.close();
            resolve(counting.result);
          };
        };
      }),
  );

for (const width of [320, 1280]) {
  test(`files chosen without a connection are sent once there is one, in a window of ${String(width)}`, async ({
    context,
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 });
    await someoneNew(context, server);
    const files = await newFiles();
    const first = files[0]?.name ?? "";
    await visit(page);
    await expect(
      page.getByRole("button", { name: "Choose files" }),
    ).toBeVisible();

    await goOffline(context);
    await choose(page, files);
    const row = waitingIn(page).getByText(
      `${first} · ${String(files.length)} files`,
    );
    await expect(row).toBeVisible();
    await expect(
      page.locator("[data-toast-id]", { hasText: "Kept on this device." }),
    ).toBeInViewport({ ratio: 1 });
    // More can be chosen in the meantime.
    await expect(
      page.getByRole("button", { name: "Choose files" }),
    ).toBeEnabled();
    const isWide = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(isWide).toBe(false);

    // The page may be closed in between.
    await page.close();
    const tab = await context.newPage();
    await tab.setViewportSize({ width, height: 800 });
    await tab.goto("/");
    await expect(waitingIn(tab).getByText("Waiting to be sent")).toBeVisible();

    await context.setOffline(false);
    await expect(waitingIn(tab)).toHaveCount(0);
    expect(await received(context, tab, first)).toEqual(asReceived(files));
    expect(await keptOn(tab)).toBe(0);
  });
}

test("a connection that goes in the middle loses nothing", async ({
  context,
  page,
}) => {
  await someoneNew(context, server);
  const files = await newFiles();
  const first = files[0]?.name ?? "";
  await visit(page);
  const uploads: string[] = [];
  let isLost = true;
  await context.route("**/api/t/**", async (route) => {
    const position = route.request().url().split("/").pop() ?? "";
    if (isLost && position !== "0") return route.abort();
    uploads.push(position);
    return route.continue();
  });
  await choose(page, files);
  await expect(waitingIn(page)).toBeVisible();
  // Nobody is offered a link that would miss some of its files.
  await expect(
    page.getByRole("button", { name: `Copy the link to ${first}` }),
  ).toHaveCount(0);

  // The server knows of it by now, and the search shows where it waits.
  await page.reload();
  await goTo(page, first, first);
  const row = waitingIn(page).locator("[data-link]");
  await expectPointed(page, row, "chosen");

  isLost = false;
  await page.reload();
  await expect(
    page.getByRole("button", { name: `Copy the link to ${first}` }),
  ).toBeVisible();
  // What had arrived is not sent again.
  expect(uploads).toEqual(files.map((_, at) => String(at)));
  await context.unroute("**/api/t/**");
  expect(await received(context, page, first)).toEqual(asReceived(files));
});

test("files that wait can be taken back", async ({ context, page }) => {
  await someoneNew(context, server);
  await visit(page);
  await goOffline(context);
  await choose(page, await newFiles());
  await waitingIn(page).getByRole("button", { name: "Discard" }).click();
  await expect(waitingIn(page)).toHaveCount(0);
  expect(await keptOn(page)).toBe(0);
});

test("files that there is no room for can be sent once there is", async ({
  context,
  page,
}) => {
  const { id } = await someoneNew(context, server);
  const files = await newFiles();
  const first = files[0]?.name ?? "";
  await visit(page);
  await goOffline(context);
  await choose(page, files);
  await expect(waitingIn(page)).toBeVisible();

  // They sent others from another device.
  const now = Math.floor(Date.now() / 1000);
  change(
    `insert into transfer (id, user_id, created_at, expires_at)
       values ('${id}', '${id}', ${String(now)}, ${String(now + 86_400)});
     insert into transfer_file (transfer_id, position, filename, size_bytes, object_key)
       values ('${id}', 0, 'other', ${String(limits.transferBytes.standard)}, '${id}');`,
  );
  await context.setOffline(false);
  const refused = await troubleWith(page, "The server refused this change.");
  await expect(refused).toContainText(first);

  change(`delete from transfer where id = '${id}';`);
  await refused.getByRole("button", { name: "Try again" }).click();
  await expect(waitingIn(page)).toHaveCount(0);
  expect(await received(context, page, first)).toEqual(asReceived(files));
});

test("signing out asks first, and takes the files off the device", async ({
  context,
  page,
}) => {
  const { name } = await someoneNew(context, server);
  await visit(page);
  await goOffline(context);
  await choose(page, await newFiles());
  await expect(waitingIn(page)).toBeVisible();
  // Nothing is sent, but signing out works.
  await context.route("**/rpc/", (route) => route.abort());
  await context.setOffline(false);
  await page.getByRole("button", { name }).click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Sign out" })
    .click();
  await expect(
    page.getByRole("button", { name: "Sign in" }).first(),
  ).toBeVisible();
  expect(await keptOn(page)).toBe(0);
});
