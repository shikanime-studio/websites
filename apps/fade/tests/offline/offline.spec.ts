import { expect, test } from "@playwright/test";
import {
  goOffline,
  opensOffline,
  saysWhenOffline,
  visit,
} from "@shikanime-studio/config/offline-tests";

opensOffline({
  "/": "Projects",
  "/projects": "Projects",
  "/settings": "Settings",
  "/plugins": "Plugins",
  "/guide/find-your-way": "Find your way around",
  "/whats-new": "What's new",
});
saysWhenOffline();

test("a project can be begun without a connection", async ({
  context,
  page,
}) => {
  await visit(page);
  await goOffline(context);
  await page.reload();
  await expect(page.getByText("No connection.").first()).toBeVisible();
  await page.getByRole("button", { name: "New project" }).first().click();
  await expect(page.getByRole("dialog")).toBeVisible();
});
