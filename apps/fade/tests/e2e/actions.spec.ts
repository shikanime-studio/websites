import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import {
  enter,
  fixture,
  leavePlugins,
  openFolder,
  openPlugins,
  photo,
  press,
  select,
  slider,
  tick,
  versions,
  withChosen,
} from "../testings/folder";

/** Plugins that change the edits of the photos that someone chose. */

const names = ["_DSC0385.JPG", "_DSC0455.JPG", "_DSC0466.JPG"] as const;
const label = "Gradual edits";

const entry = (page: Page) =>
  page
    .getByRole("list", { name: "Modules" })
    .getByRole("listitem", { name: label, exact: true });
const question = (page: Page) =>
  page.getByRole("alertdialog", { name: `Let ${label} change your edits?` });
const openMenu = (page: Page) =>
  page.getByRole("button", { name: "More for the chosen photos" }).click();
const inMenu = (page: Page, name: string) =>
  page.getByRole("menuitem", { name, exact: true });

const preview = (page: Page) => page.getByRole("dialog", { name: label });
const planned = (page: Page, name: string) =>
  preview(page).getByRole("listitem", { name });

/** How bright a small picture is, from 0 to 255; 0 while it isn't drawn. */
const brightness = (page: Page, name: string) =>
  planned(page, name)
    .locator("canvas")
    .evaluateAll((all) => {
      const [canvas] = all;
      if (!(canvas instanceof HTMLCanvasElement)) return 0;
      const { width, height } = canvas;
      const context = canvas.getContext("2d");
      if (!context) return 0;
      const { data } = context.getImageData(0, 0, width, height);
      return data.reduce((sum, value) => sum + value, 0) / data.length;
    });

async function allow(page: Page) {
  await entry(page)
    .getByRole("button", { name: `Add ${label}` })
    .click();
  await question(page).getByRole("button", { name: "Allow and add" }).click();
  await expect(
    entry(page).getByRole("switch", { name: label, exact: true }),
  ).toBeChecked({ timeout: 40000 });
}

/** The exposure of a photo, once its edits are there. */
async function expectExposure(page: Page, name: string, value: number) {
  await select(page, name);
  await expect(photo(page, name)).toBeVisible();
  await expect
    .poll(async () =>
      Number(await slider(page, "Exposure").getAttribute("aria-valuenow")),
    )
    .toBeCloseTo(value);
}

test("an action is added only once someone lets it change edits", async ({
  page,
}) => {
  await page.goto("/modules?tags=%5B%22action%22%5D");
  await entry(page)
    .getByRole("button", { name: `Add ${label}` })
    .click();
  await expect(question(page)).toContainText("undo");
  await question(page).getByRole("button", { name: "Cancel" }).click();
  await expect(question(page)).toBeHidden();
  await expect(entry(page).getByRole("switch")).toHaveCount(0);

  await allow(page);
  // It is still allowed the next time, until someone deletes it.
  await page.reload();
  await expect(entry(page).getByRole("switch")).toBeChecked();
  await entry(page).getByRole("link", { name: label }).click();
  await page.getByRole("button", { name: `Delete ${label}` }).click();
  await expect(
    page.getByRole("button", { name: `Add ${label}` }),
  ).toBeVisible();
});

test("a row of photos goes from the edits of its first to its last", async ({
  page,
}) => {
  await openFolder(page, names.map(fixture));
  await press(page, "Exposure", "End");
  const most = Number(
    await slider(page, "Exposure").getAttribute("aria-valuemax"),
  );
  expect(most).toBeGreaterThan(0);
  await expectExposure(page, names[0], most);
  await expectExposure(page, names[2], 0);

  await openPlugins(page);
  await allow(page);
  await leavePlugins(page);

  await enter(page, "Library");
  await tick(page, names[0]);
  await tick(page, names[1]);
  await openMenu(page);
  await expect(inMenu(page, `${label} (from 3 photos)`)).toBeDisabled();
  await page.keyboard.press("Escape");
  await tick(page, names[2]);
  await withChosen(page, label);
  await expect(planned(page, names[0])).toContainText("Stays as it is");
  await expect(planned(page, names[2])).toContainText("Stays as it is");
  await expect(planned(page, names[1])).toContainText(
    `Exposure ${(most / 2).toFixed(2)}`,
  );
  await expect
    .poll(() => brightness(page, names[1]), { timeout: 40000 })
    .toBeGreaterThan(0);
  const after = await brightness(page, names[1]);
  await preview(page).getByRole("radio", { name: "Before" }).click();
  await expect.poll(() => brightness(page, names[1])).toBeLessThan(after);
  await preview(page).getByRole("button", { name: "Cancel" }).click();
  await expect(preview(page)).toBeHidden();
  await expect(
    page.getByRole("status", { name: "What was changed" }),
  ).toBeEmpty();

  const carryOut = async () => {
    await withChosen(page, label);
    await preview(page).getByRole("button", { name: "Change 1 photo" }).click();
    await expect(preview(page)).toBeHidden();
    await expect(
      page.getByRole("status", { name: "What was changed" }),
    ).toHaveText("1 of 3 photos changed", { timeout: 40000 });
  };
  await carryOut();
  await withChosen(page, "Undo the last change to several photos");
  await expect(
    page.getByRole("status", { name: "What was changed" }),
  ).toHaveText("Undone on 1 of 1 photos");
  await carryOut();
  await page.getByRole("button", { name: "Unselect all" }).click();

  await enter(page, "Color");
  await expectExposure(page, names[1], most / 2);
  expect(await versions(page).count()).toBeGreaterThan(1);
  await expectExposure(page, names[0], most);
  await expectExposure(page, names[2], 0);
});
