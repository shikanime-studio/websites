import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import { standInForMaps } from "@shikanime-studio/foundation/testings/google-maps";
import * as fc from "fast-check";
import {
  enterLibrary,
  fixture,
  openFolder,
  openPanel,
  tick,
} from "../testings/folder";

/** Where a photo was taken, on a map in Info. */

const shot = fixture("_DSC0385.JPG");
const other = fixture("_DSC0455.JPG");

const tap = fc.record({
  x: fc.integer({ min: 10, max: 200 }),
  y: fc.integer({ min: 10, max: 190 }),
});
const found = fc.record({
  label: fc.stringMatching(/^[A-Z][a-z]{4,12} [A-Z][a-z]{4,12}$/),
  lat: fc.integer({ min: -80, max: 80 }),
  lon: fc.integer({ min: -170, max: 170 }),
});

const mapOf = (page: Page) =>
  page.getByRole("region", { name: "Map of the location" });
const location = (page: Page, text: string) =>
  page.getByRole("button", { name: `Location: ${text}`, exact: true });
const openMap = (page: Page) =>
  page.getByRole("button", { name: "Map", exact: true }).click();

/** Presses the map, and waits until the place is in the files. */
async function press(page: Page, position: { x: number; y: number }) {
  const before = await mapOf(page).getAttribute("data-pin");
  await mapOf(page).click({ position });
  await expect(mapOf(page)).not.toHaveAttribute("data-pin", before ?? "");
  const pin = await mapOf(page).getAttribute("data-pin");
  const text = (pin ?? "").replace(",", ", ");
  await expect(location(page, text)).toBeVisible();
  await expect(page.getByLabel("Writing into the file")).toHaveCount(0);
  return text;
}

test("a press on the map says where a photo was taken", async ({ page }) => {
  const asked = await standInForMaps(page);
  await openFolder(page, [shot, other]);
  await openPanel(page, "Info");
  await expect(location(page, "None")).toBeVisible();
  // Google hears of nobody before they open the map.
  expect(asked).toEqual([]);
  await openMap(page);
  await expect(mapOf(page)).toHaveAttribute("data-pin", "");
  await mapOf(page).evaluate((host) => host.setAttribute("data-first", "yes"));
  // This key moves the map. Anywhere else, it goes to the next photo.
  await mapOf(page).dispatchEvent("keydown", {
    key: "ArrowRight",
    code: "ArrowRight",
    bubbles: true,
  });
  const [first, second] = await generated(
    "taps",
    fc.uniqueArray(tap, { minLength: 2, maxLength: 2 }),
  );
  await press(page, first!);
  const text = await press(page, second!);
  const link = page.getByRole("link", { name: /Google Maps/ });
  await expect(link).toHaveAttribute(
    "href",
    `https://www.google.com/maps/search/?api=1&query=${text.replace(" ", "")}`,
  );
  // Each map that is made is billed, and these were both on one.
  await expect(mapOf(page)).toHaveAttribute("data-first", "yes");

  await page.reload();
  await openPanel(page, "Info");
  await expect(location(page, text)).toBeVisible();
});

test("a place is found by its name, for all photos that are chosen", async ({
  page,
}) => {
  await standInForMaps(page);
  const place = await generated("place", found);
  await page.route("**/api/places?*", (route) =>
    route.fulfill({ json: { places: [place] } }),
  );
  await openFolder(page, [shot, other]);
  await enterLibrary(page, "Info");
  await tick(page, shot.name);
  await tick(page, other.name);
  await openMap(page);
  await page
    .getByRole("combobox", { name: "Search a place" })
    .fill(place.label.slice(0, 7));
  await page.getByRole("option", { name: place.label }).click();
  const text = `${place.lat}, ${place.lon}`;
  await expect(location(page, text)).toBeVisible();
  await expect(mapOf(page)).toHaveAttribute(
    "data-pin",
    `${place.lat},${place.lon}`,
  );
  await expect(page.getByLabel("Writing into the file")).toHaveCount(0);
  await tick(page, shot.name);
  await expect(location(page, text)).toBeVisible();
});

test("a location can be typed while Google is away", async ({ page }) => {
  await page.route("https://maps.googleapis.com/**", (route) => route.abort());
  await openFolder(page, [shot]);
  await openPanel(page, "Info");
  await openMap(page);
  await expect(page.getByText("The map can't be loaded now.")).toBeVisible();
  await location(page, "None").click();
  const field = page.getByLabel("Location", { exact: true });
  await field.fill("48.8584, 2.2945");
  await field.press("Enter");
  await expect(location(page, "48.8584, 2.2945")).toBeVisible();
});
