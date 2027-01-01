import { expect, test } from "@playwright/test";
import { trouble } from "@shikanime-studio/config/attention";
import {
  goOffline,
  opensOffline,
  saysWhenOffline,
  visit,
} from "@shikanime-studio/config/offline-tests";

opensOffline({
  "/": "Projects",
  "/projects": "Projects",
  "/project": "Projects",
  "/settings": "Settings",
  "/modules": "Modules",
  "/guide/find-your-way": "Find your way around",
  "/legal/privacy": "Privacy",
  "/whats-new": "News",
});
saysWhenOffline();

test("a project can be begun without a connection", async ({
  context,
  page,
}) => {
  await visit(page);
  await goOffline(context);
  await page.reload();
  await expect(trouble(page, "No connection.")).toBeAttached();
  await page.getByRole("button", { name: "New project" }).first().click();
  await expect(page.getByRole("menuitem", { name: "Photos" })).toBeEnabled();
  await expect(
    page.getByRole("menuitem", { name: "Another device" }),
  ).toBeDisabled();
});
