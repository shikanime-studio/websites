import { expect, test } from "@playwright/test";
import { trouble } from "@shikanime-studio/config/attention";
import {
  goOffline,
  opensOffline,
  saysWhenOffline,
  visit,
} from "@shikanime-studio/config/offline-tests";

opensOffline({
  "/": /./,
  "/following": "Following",
  "/settings": "Settings",
  "/guide": "Reiya",
  "/legal/privacy": "Privacy",
  "/whats-new": "What's new",
});
saysWhenOffline();

test("what was explored is still there without a connection", async ({
  context,
  page,
}) => {
  await visit(page, "/explore");
  const cards = page.getByRole("tabpanel").getByRole("heading");
  await expect(cards.first()).toBeVisible();
  const seen = await cards.allInnerTexts();
  await goOffline(context);
  await page.reload();
  await expect(trouble(page, "No connection.")).toBeAttached();
  await expect.poll(() => cards.allInnerTexts()).toEqual(seen);
});

test("a page that was never read says so, and opens once it can", async ({
  context,
  page,
}) => {
  await visit(page, "/following");
  await goOffline(context);
  await page.goto("/explore");
  const failed = page.getByRole("heading", { name: "This page did not open" });
  await expect(failed).toBeVisible();
  await context.setOffline(false);
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(failed).toBeHidden();
});
