import type { Sortie } from "./people";
import { expect, test } from "@playwright/test";
import {
  goOffline,
  opensOffline,
  saysWhenOffline,
  visit,
} from "@shikanime-studio/config/offline-tests";
import * as fc from "fast-check";
import offline from "../../playwright.offline.config";
import { someoneWith } from "./people";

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

opensOffline({ "/": "A date everyone has free." });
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
  await expect(tab.getByText("No connection.").first()).toBeVisible();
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
