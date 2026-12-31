import type { Page } from "@playwright/test";
import type { Sortie } from "../testings/someone-with";
import { expect, test } from "@playwright/test";
import { trouble, troubleWith } from "@shikanime-studio/config/attention";
import {
  goOffline,
  opensOffline,
  saysWhenOffline,
  visit,
} from "@shikanime-studio/config/offline-tests";
import * as fc from "fast-check";
import offline from "../../playwright.offline.config";
import { onServer, someoneWith } from "../testings/someone-with";

const words = fc
  .array(fc.stringMatching(/^[A-Z][a-z]{2,8}$/), { minLength: 2, maxLength: 4 })
  .map((parts) => parts.join(" "));

/** Another sortie each time. A failure shows which. */
const newSortie = async (): Promise<Sortie> => {
  const [sortie] = await fc.sample(fc.record({ title: words, place: words }), {
    numRuns: 1,
  });
  if (!sortie) throw new Error("Nothing was generated.");
  await test.info().attach("sortie", { body: JSON.stringify(sortie) });
  return sortie;
};

const server = {
  baseURL: offline.use?.baseURL ?? "",
  secret: "only-for-the-browser-tests-0123456789",
};

opensOffline({
  "/": "A date everyone has free.",
  "/guide/get-started": "Get started with Sorties",
  "/legal/privacy": "Privacy",
  "/whats-new": "News",
});
saysWhenOffline();

test("a sortie opened by its link is still there on the day, without a connection", async ({
  browser,
  context,
  page,
}) => {
  const sortie = await newSortie();
  const owner = await browser.newContext();
  const { shareToken } = await someoneWith(owner, sortie, server);
  await visit(page, `/s/${shareToken}`);
  await expect(page.getByRole("heading", { name: sortie.title })).toBeVisible();
  await goOffline(context);
  const tab = await context.newPage();
  await tab.goto(`/s/${shareToken}`);
  await expect(tab.getByRole("heading", { name: sortie.title })).toBeVisible();
  await expect(tab.getByText(sortie.place).first()).toBeVisible();
  await expect(trouble(tab, "No connection.")).toBeAttached();
});

test("their own sorties are there without a connection, until they sign out", async ({
  context,
  page,
}) => {
  const sortie = await newSortie();
  const { name } = await someoneWith(context, sortie, server);
  const onBoard = page.getByRole("link", { name: sortie.title });
  await visit(page);
  await onBoard.click();
  await expect(page.getByRole("heading", { name: sortie.title })).toBeVisible();

  await goOffline(context);
  await page.goto("/");
  await expect(page.getByRole("button", { name })).toBeVisible();
  await onBoard.click();
  await expect(page.getByRole("heading", { name: sortie.title })).toBeVisible();
  await expect(page.getByText(sortie.place).first()).toBeVisible();

  await context.setOffline(false);
  await page.goto("/");
  await page.getByRole("button", { name }).click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  const landing = page.getByRole("heading", {
    name: "A date everyone has free.",
  });
  await expect(landing).toBeVisible();

  // Whoever has the device next finds nothing.
  await goOffline(context);
  await page.goto("/");
  await expect(landing).toBeVisible();
  await expect(onBoard).toHaveCount(0);
});

test("a sortie made without a connection is sent once there is one", async ({
  context,
  page,
}) => {
  const { name } = await someoneWith(context, await newSortie(), server);
  const { title } = await newSortie();
  await visit(page);
  await expect(page.getByRole("button", { name })).toBeVisible();

  await goOffline(context);
  await page.goto("/");
  await page.getByLabel("Title").fill(title);
  await page.getByRole("button", { name: "Get the link" }).click();
  await expect(page).toHaveURL("/");
  const inList = (shown: Page) =>
    shown.getByRole("listitem").filter({ hasText: title });
  await expect(inList(page)).toBeVisible();

  // The page may be closed in between.
  await page.close();
  const tab = await context.newPage();
  await tab.goto("/");
  await expect(inList(tab)).toBeVisible();
  const waiting = tab.getByText("Waiting to be sent");
  await expect(waiting).toBeVisible();

  await context.setOffline(false);
  const sent = tab.getByRole("link", { name: title });
  await expect(sent).toHaveCount(1);
  await expect(waiting).toHaveCount(0);
  await sent.click();
  await expect(tab.getByRole("heading", { name: title })).toBeVisible();
});

test("a change that is refused later can be given up", async ({
  browser,
  context,
  page,
}) => {
  const sortie = await newSortie();
  const { shareToken } = await someoneWith(
    await browser.newContext(),
    sortie,
    server,
  );
  await someoneWith(context, await newSortie(), server);
  await visit(page, `/s/${shareToken}`);
  const join = page.getByRole("button", { name: "Join", exact: true });
  await expect(join).toBeVisible();

  await goOffline(context);
  await join.click();
  await expect(join).toHaveCount(0);
  const waiting = page.getByText("Waiting to be sent");
  await expect(waiting).toBeVisible();

  // It is gone by then.
  await onServer(`delete from sortie where share_token = '${shareToken}'`);
  await context.setOffline(false);
  const refused = await troubleWith(page, "The server refused this change.");
  await expect(refused).toContainText("Join");
  await expect(refused).toBeInViewport({ ratio: 1 });
  await expect(waiting).toHaveCount(0);

  // It is told again until someone decides.
  await page.goto("/");
  const again = await troubleWith(page, "The server refused this change.");
  await again.getByRole("button", { name: "Discard" }).click();
  await expect(again).toHaveCount(0);
});

test("what is not sent yet can be taken back", async ({
  browser,
  context,
  page,
}) => {
  const { shareToken } = await someoneWith(
    await browser.newContext(),
    await newSortie(),
    server,
  );
  await someoneWith(context, await newSortie(), server);
  await visit(page, `/s/${shareToken}`);
  const join = page.getByRole("button", { name: "Join", exact: true });
  await expect(join).toBeVisible();

  await goOffline(context);
  await join.click();
  await expect(join).toHaveCount(0);
  await page.getByRole("button", { name: "Discard" }).click();
  await expect(join).toBeVisible();
  await expect(page.getByText("Waiting to be sent")).toHaveCount(0);
});
