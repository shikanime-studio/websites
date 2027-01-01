import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import {
  fixture,
  openFolder,
  openPlugins,
  picture,
  settled,
  slider,
  versions,
} from "../testings/folder";

/** Trying a module at once, in a new step of the open photo. */

const camera = fixture("_DSC0385.JPG");

const card = (page: Page, name: string) =>
  page
    .getByRole("list", { name: "Modules" })
    .getByRole("listitem", { name, exact: true });
const adder = (page: Page, name: string) =>
  card(page, name).getByRole("button", { name: `Add a step with ${name}` });

test("a module is added, and then tried on the photo with one press", async ({
  page,
}) => {
  test.setTimeout(240_000);
  await openFolder(page, [camera]);
  const original = await settled(page, camera.name);
  await openPlugins(page);

  // It is there from the start, so that nothing moves, and says what is missing.
  const turnOn = card(page, "Pixelate").getByRole("switch");
  await expect(adder(page, "Pixelate")).toHaveAttribute(
    "aria-disabled",
    "true",
  );
  await turnOn.click();
  await expect(turnOn).toBeChecked({ timeout: 40_000 });
  await adder(page, "Pixelate").click();

  await expect(page).toHaveURL(/\/project\//);
  await expect(slider(page, "Pixel size")).toBeVisible();
  await expect(slider(page, "Pixel size")).toBeInViewport();
  await expect.poll(() => picture(page, camera.name)).not.toBe(original);
  await expect(versions(page)).toHaveCount(2);
  await expect(
    page.getByRole("button", { name: /^Pixelate/ }).first(),
  ).toBeVisible();
});

test("without a photo of one's own there is nothing to add a step to", async ({
  page,
}) => {
  await page.goto("/modules");
  await expect(adder(page, "Grain")).toHaveAttribute("aria-disabled", "true");
  await adder(page, "Grain").hover();
  const reasons = page
    .getByText("Open a photo first")
    .filter({ visible: true });
  await expect(reasons).toHaveCount(1);
  // What makes no step has no such button.
  await expect(adder(page, "Lens")).toHaveCount(0);
});
