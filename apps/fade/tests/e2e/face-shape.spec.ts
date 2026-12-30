import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { DrawnApart, DrawnFaces, drawnPeople, DrawnSize } from "./drawn-face";
import {
  colorsAt,
  leavePlugins,
  openFolder,
  openPlugins,
  photo,
  press,
  settled,
  slider,
} from "./folder";

/**
 * Changing the shape of faces, on two people who are only drawn. The points of
 * their faces are found by the model itself.
 */

/** Places of the face on the left, or of the other, in distances of the eyes. */
const placeOf = (who: 0 | 1, right: number, below: number) => {
  const { x, y } = DrawnFaces[who];
  return [
    (x + right * DrawnApart) / DrawnSize.width,
    (y + below * DrawnApart) / DrawnSize.height,
  ] as const;
};
/** Just inside of both cheeks. Beside them is dark hair. */
const Cheeks = [-0.89, 0.89] as const;
/** The wall between the two, and what they wear. */
const Elsewhere = [[0.5, 0.2], placeOf(0, 0, 3.6), placeOf(1, 0, 3.6)] as const;

/** How bright the cheeks are, from left to right. */
async function cheeksOf(page: Page, name: string, who: 0 | 1) {
  const colors = await colorsAt(
    page,
    name,
    Cheeks.map((right) => placeOf(who, right, 0.45)),
  );
  return colors.map(([red]) => red);
}

/** Hair is dark, and skin is not. */
const Between = 120;

const status = (page: Page) =>
  page.getByRole("group", { name: /tools$/ }).getByRole("status");

async function openDrawn(page: Page) {
  const file = await drawnPeople(page);
  await openFolder(page, [file], "/?workspace=effects");
  await settled(page, file.name);
  return file.name;
}

async function addStep(page: Page) {
  await page.getByRole("button", { name: "Retouch people" }).click();
  await page
    .getByRole("menuitem", { name: "Change the shape of faces" })
    .click();
}

test("a slider makes both faces slimmer, evenly, and nothing else", async ({
  page,
}) => {
  const name = await openDrawn(page);
  const elsewhere = await colorsAt(page, name, Elsewhere);
  for (const who of [0, 1] as const) {
    expect(Math.min(...(await cheeksOf(page, name, who)))).toBeGreaterThan(
      Between,
    );
  }
  await addStep(page);
  await press(page, "Face width", "Home");
  for (const who of [0, 1] as const) {
    await expect
      .poll(async () => Math.max(...(await cheeksOf(page, name, who))))
      .toBeLessThan(Between);
  }
  await settled(page, name);
  expect(await colorsAt(page, name, Elsewhere)).toEqual(elsewhere);
});

test("only the person that is chosen changes", async ({ page }) => {
  const name = await openDrawn(page);
  await addStep(page);
  const people = page.getByRole("group", { name: "People", exact: true });
  await people.getByRole("combobox", { name: "Who" }).click();
  await page.getByRole("option", { name: "Person 2, from the left" }).click();
  await press(page, "Face width", "Home");
  await expect
    .poll(async () => Math.max(...(await cheeksOf(page, name, 1))))
    .toBeLessThan(Between);
  expect(Math.min(...(await cheeksOf(page, name, 0)))).toBeGreaterThan(Between);
});

test("it says why nothing changes where no face is found", async ({ page }) => {
  await page.goto("/");
  const bytes = await page.evaluate(async () => {
    const canvas = new OffscreenCanvas(600, 400);
    const context = canvas.getContext("2d")!;
    context.fillStyle = "#7f8c96";
    context.fillRect(0, 0, 600, 400);
    const blob = await canvas.convertToBlob({ type: "image/png" });
    return [...new Uint8Array(await blob.arrayBuffer())];
  });
  const wall = { name: "wall.png", bytes: Uint8Array.from(bytes) };
  await openFolder(page, [wall], "/?workspace=effects");
  await settled(page, wall.name);
  await press(page, "Face width", "Home");
  await expect(status(page).filter({ hasText: "No people" })).toBeVisible();

  // And when it may not look for any.
  await openPlugins(page);
  await page.getByRole("switch", { name: "People", exact: true }).click();
  await leavePlugins(page);
  await expect(slider(page, "Face width")).toHaveAttribute(
    "aria-disabled",
    "true",
  );
});

test.describe("on a phone", () => {
  test.use({
    viewport: { width: 390, height: 700 },
    hasTouch: true,
    isMobile: true,
  });

  test("a face can be changed with a thumb", async ({ page }) => {
    const name = await openDrawn(page);
    await page.getByRole("button", { name: "Change steps" }).tap();
    await page
      .getByRole("menuitem", { name: "Change the shape of faces" })
      .tap();
    await expect(slider(page, "Eye size")).toBeVisible();
    await expect(photo(page, name)).toBeVisible();
    await press(page, "Face width", "Home");
    await expect
      .poll(async () => Math.max(...(await cheeksOf(page, name, 0))))
      .toBeLessThan(Between);
  });
});
