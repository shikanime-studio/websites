import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { testGuide } from "@shikanime-studio/config/guide-page";
import { fixture, openFolder, photo, search } from "./folder";

/** Learning how to do something in Fade, while doing it. */

const name = "_DSC0385.JPG";
const guide = (page: Page) =>
  page.getByRole("region", { name: "Guide", exact: true });
const title = (page: Page, name: string) =>
  page.getByRole("article").getByRole("heading", { name, level: 1 });

test("the guide is read beside the photo", async ({ page }) => {
  await openFolder(page, [fixture(name)]);
  await page.getByRole("tab", { name: "Guide", exact: true }).click();
  const panel = guide(page);
  await expect(title(page, "Fade")).toBeVisible();

  // A link of the guide opens in it, and the photo stays.
  await panel.getByRole("link", { name: "Fix a photo", exact: true }).click();
  await expect(title(page, "Fix a photo")).toBeVisible();
  await expect(photo(page, name)).toBeVisible();

  // Pictures are small there, and can be looked at.
  const small = panel.getByRole("img", { name: "The sliders of Light" });
  await small.click();
  await expect(
    page.getByRole("dialog").getByRole("img", { name: "The sliders of Light" }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);

  await panel.getByRole("button", { name: "Back to the page before" }).click();
  await expect(title(page, "Fade")).toBeVisible();
  await expect(photo(page, name)).toBeVisible();
});

test("a page of the guide is found by its name in the search", async ({
  page,
}) => {
  await openFolder(page, [fixture(name)]);
  await search(page, "finish a shoot");
  await expect(title(page, "Finish a shoot")).toBeVisible();
  await expect(photo(page, name)).toBeVisible();
});

testGuide("/projects", new URL("../../guide/", import.meta.url));
