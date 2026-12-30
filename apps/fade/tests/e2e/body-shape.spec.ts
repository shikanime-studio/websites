import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { drawnBodies, DrawnBodies, DrawnSides, DrawnSize } from "./drawn-body";
import { drawnPeople } from "./drawn-face";
import { colorsAt, openFolder, photo, press, settled, slider } from "./folder";

/**
 * Changing the shape of bodies, on two people who are only drawn. Their joints
 * are found by the model itself.
 */

type Who = 0 | 1;

/** So many pixels from the middle of the shoulders of one of them. */
const placeOf = (who: Who, right: number, below: number) => {
  const { x, y } = DrawnBodies[who];
  return [
    (x + right) / DrawnSize.width,
    (y + below) / DrawnSize.height,
  ] as const;
};
/** The wall between the two, and the middle of what they wear. */
const Elsewhere = [[0.5, 0.2], placeOf(0, 0, 80), placeOf(1, 0, 80)] as const;

/** How bright it is just inside (or outside) both sides, from left to right. */
async function sidesOf(
  page: Page,
  name: string,
  who: Who,
  part: keyof typeof DrawnSides,
  outside = -5,
) {
  const { half, down } = DrawnSides[part];
  const colors = await colorsAt(
    page,
    name,
    [-1, 1].map((side) => placeOf(who, side * (half + outside), down)),
  );
  return colors.map(([, green]) => green);
}

/** The wall is light, and clothes are not. */
const Between = 120;

const status = (page: Page) =>
  page.getByRole("group", { name: /tools$/ }).getByRole("status");

async function openDrawn(page: Page) {
  const file = await drawnBodies(page);
  await openFolder(page, [file], "/?workspace=effects");
  await settled(page, file.name);
  return file.name;
}

async function addStep(page: Page) {
  await page.getByRole("button", { name: "Retouch people" }).click();
  await page
    .getByRole("menuitem", { name: "Change the shape of bodies" })
    .click();
}

test("a slider makes both waists slimmer, evenly, and nothing else", async ({
  page,
}) => {
  const asked: string[] = [];
  page.context().on("request", (request) => {
    if (request.url().includes("/api/models/")) asked.push(request.url());
  });
  const name = await openDrawn(page);
  const elsewhere = await colorsAt(page, name, Elsewhere);
  for (const who of [0, 1] as const) {
    const waist = await sidesOf(page, name, who, "waist");
    expect(Math.max(...waist)).toBeLessThan(Between);
  }
  await addStep(page);
  expect(asked.filter((url) => url.includes("body"))).toEqual([]);
  await press(page, "Waist width", "Home");
  for (const who of [0, 1] as const) {
    await expect
      .poll(async () => Math.min(...(await sidesOf(page, name, who, "waist"))))
      .toBeGreaterThan(Between);
  }
  await settled(page, name);
  const now = await colorsAt(page, name, Elsewhere);
  now.forEach((color, place) =>
    color.forEach((value, channel) => {
      expect(Math.abs(value - elsewhere[place]![channel]!)).toBeLessThan(3);
    }),
  );
});

test("only the person that is chosen changes", async ({ page }) => {
  const name = await openDrawn(page);
  await addStep(page);
  const people = page.getByRole("group", { name: "People", exact: true });
  await people.getByRole("combobox", { name: "Who" }).click();
  await page.getByRole("option", { name: "Person 2, from the left" }).click();
  await press(page, "Hip width", "End");
  await expect
    .poll(async () => Math.max(...(await sidesOf(page, name, 1, "hips", 5))))
    .toBeLessThan(Between);
  const other = await sidesOf(page, name, 0, "hips", 5);
  expect(Math.min(...other)).toBeGreaterThan(Between);
});

/** Only the heads of two people. */
async function drawnHeads(page: Page) {
  const { name, bytes } = await drawnPeople(page);
  const cut = await page.evaluate(
    async (all) => {
      const picture = await createImageBitmap(new Blob([Uint8Array.from(all)]));
      const canvas = new OffscreenCanvas(picture.width, 560);
      canvas.getContext("2d")!.drawImage(picture, 0, 0);
      const blob = await canvas.convertToBlob({ type: "image/png" });
      return [...new Uint8Array(await blob.arrayBuffer())];
    },
    [...bytes],
  );
  return { name, bytes: Uint8Array.from(cut) };
}

test("it says why nothing changes where no body shows", async ({ page }) => {
  const file = await drawnHeads(page);
  await openFolder(page, [file], "/?workspace=effects");
  await settled(page, file.name);
  await press(page, "Waist width", "Home");
  await expect(status(page).filter({ hasText: "No body" })).toBeVisible();
});

test("without a connection for its model, masks still work", async ({
  page,
}) => {
  let isOffline = true;
  await page
    .context()
    .route("**/api/models/body*", (route) =>
      isOffline ? route.abort() : route.continue(),
    );
  const name = await openDrawn(page);
  await addStep(page);
  await press(page, "Waist width", "Home");
  const failed = status(page).filter({ hasText: "could not be downloaded" });
  await expect(failed).toBeVisible();
  await expect(
    page.getByRole("group", { name: "People", exact: true }),
  ).not.toContainText("could not be downloaded");
  isOffline = false;
  await page.getByRole("button", { name: "Try again" }).click();
  await expect
    .poll(async () => Math.min(...(await sidesOf(page, name, 0, "waist"))))
    .toBeGreaterThan(Between);
  await expect(failed).toBeHidden();
});

test.describe("on a phone", () => {
  test.use({
    viewport: { width: 390, height: 700 },
    hasTouch: true,
    isMobile: true,
  });

  test("a body can be changed with a thumb", async ({ page }) => {
    const name = await openDrawn(page);
    await page.getByRole("button", { name: "Change steps" }).tap();
    await page
      .getByRole("menuitem", { name: "Change the shape of bodies" })
      .tap();
    await expect(slider(page, "Leg width")).toBeVisible();
    await expect(photo(page, name)).toBeVisible();
    await press(page, "Waist width", "Home");
    await expect
      .poll(async () => Math.min(...(await sidesOf(page, name, 0, "waist"))))
      .toBeGreaterThan(Between);
  });
});
