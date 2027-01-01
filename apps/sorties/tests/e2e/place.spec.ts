import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import { standInForMaps } from "@shikanime-studio/foundation/testings/google-maps";
import * as fc from "fast-check";
import { makeQuickly, person } from "../testings/people";

const PHONE = { width: 390, height: 844 };

const name = fc.stringMatching(/^[A-Z][a-z]{4,12} [A-Z][a-z]{4,12}$/);
const found = fc.record({
  label: name,
  lat: fc.integer({ min: -80, max: 80 }),
  lon: fc.integer({ min: -170, max: 170 }),
});

test("a place is tapped on the map, and gets its name", async ({ browser }) => {
  const { page } = await person(browser, "Mei");
  await page.setViewportSize(PHONE);
  const askedOfGoogle = await standInForMaps(page);
  const label = await generated("place", name);
  const tap = await generated(
    "tap",
    fc.record({
      x: fc.integer({ min: 10, max: 250 }),
      y: fc.integer({ min: 10, max: 270 }),
    }),
  );
  await page.route("**/api/places?**", (route) =>
    route.fulfill({ json: { places: [{ label, lat: 0, lon: 0 }] } }),
  );
  await makeQuickly(page, "Tea in the garden");
  await page.getByRole("button", { name: "Add a place" }).click();
  // Google hears of nobody before that.
  expect(askedOfGoogle).toEqual([]);
  await page.getByRole("button", { name: "Choose on the map" }).click();
  const map = page.getByRole("region", { name: "Map of the place" });
  await expect(map).toHaveAttribute("data-pin", "");
  await map.click({ position: tap });
  await expect(page.getByRole("button", { name: label })).toBeVisible();

  // The name is that of the nearest place. The pin stays where it was put.
  const pin = await map.getAttribute("data-pin");
  expect(pin).toMatch(/^-?[\d.]+,-?[\d.]+$/);
  expect(pin).not.toBe("0,0");
  await page.getByRole("button", { name: "Save the place" }).click();
  await expect(
    page.getByRole("button", { name: "Change the place" }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: label })).toHaveAttribute(
    "href",
    new RegExp(`query=${encodeURIComponent(pin ?? "")}$`),
  );
});

test("a place is found by its name, even after an answer that makes no sense", async ({
  browser,
}) => {
  const { page } = await person(browser, "Mika");
  await standInForMaps(page);
  const place = await generated("place", found);
  let answer = await generated(
    "junk",
    fc.oneof(
      fc.jsonValue(),
      fc.record({ places: fc.array(fc.integer(), { minLength: 1 }) }),
      // A place that is on no map.
      fc.constant({ places: [{ label: "Nowhere", lat: 91, lon: 0 }] }),
    ),
  );
  await page.route("**/api/places?*", (route) =>
    route.fulfill({ json: answer }),
  );

  await makeQuickly(page, "Tea");
  await page.getByRole("button", { name: "Add a place" }).click();
  const field = page.getByRole("combobox", { name: /^Location/ });
  const start = place.label.slice(0, 5);
  await field.fill(start);
  // Nothing was found, and what was typed can still be used.
  await expect(page.getByRole("option")).toHaveCount(1);
  await expect(page.getByRole("option", { name: start })).toBeVisible();

  answer = { places: [place] };
  await field.fill(place.label.slice(0, 7));
  await page.getByRole("option", { name: place.label }).click();
  await expect(page.getByRole("button", { name: place.label })).toBeVisible();
  await page.getByRole("button", { name: "Choose on the map" }).click();
  await expect(
    page.getByRole("region", { name: "Map of the place" }),
  ).toHaveAttribute("data-pin", `${place.lat},${place.lon}`);
});

test("a place that was only typed is kept, with Google and the search away", async ({
  browser,
}) => {
  const { page } = await person(browser, "Nao");
  const label = await generated("place", name);
  await page.route("https://maps.googleapis.com/**", (route) => route.abort());
  await page.route("**/api/places?*", (route) => route.abort());
  await makeQuickly(page, "Tea");
  await page.getByRole("button", { name: "Add a place" }).click();
  await page.getByRole("button", { name: "Choose on the map" }).click();
  await expect(page.getByText("The map can’t be loaded now.")).toBeVisible();
  await page.getByRole("combobox", { name: /^Location/ }).fill(label);
  // It is not picked from the list: they go on to the button.
  await page.getByRole("button", { name: "Save the place" }).click();
  await expect(page.getByText(label)).toBeVisible();
});
