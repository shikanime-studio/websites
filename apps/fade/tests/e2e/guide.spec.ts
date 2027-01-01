import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { testGuide } from "@shikanime-studio/config/guide-page";
import {
  fixture,
  openFolder,
  pageTab,
  photo,
  search,
} from "../testings/folder";

/** Learning how to do something in Fade. */

const name = "_DSC0385.JPG";
const title = (page: Page, name: string) =>
  page.getByRole("article").getByRole("heading", { name, level: 1 });

test("the guide is a tab, and the photo is there again after it", async ({
  page,
}) => {
  await openFolder(page, [fixture(name)]);
  const tabs = page.getByRole("banner");
  await tabs.getByRole("link", { name: "Guide", exact: true }).click();
  await expect(title(page, "Fade")).toBeVisible();
  await tabs.getByRole("link", { name: "Photos", exact: true }).click();
  await expect(photo(page, name)).toBeVisible();
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test("the guide is behind the name of the app", async ({ page }) => {
    await openFolder(page, [fixture(name)]);
    const apps = page.getByRole("button", { name: "Fade: change app" });
    await apps.tap();
    const guide = page
      .getByRole("banner")
      .getByRole("link", { name: /^Guide/ });
    await guide.tap();
    await expect(title(page, "Fade")).toBeVisible();
    await expect(guide).toBeHidden();
    await pageTab(page, "Photos").tap();
    await expect(photo(page, name)).toBeVisible();
  });
});

test("a page of the guide is found by its name in the search", async ({
  page,
}) => {
  await openFolder(page, [fixture(name)]);
  // No tool has this name: the search would open that first.
  await search(page, "edit several photos");
  await expect(title(page, "Edit several photos")).toBeVisible();
});

testGuide("/", new URL("../../guide/", import.meta.url));
