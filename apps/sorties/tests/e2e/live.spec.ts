import type { Browser, Page } from "@playwright/test";
import type { Person } from "../testings/people";
import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import { ownBrowser } from "@shikanime-studio/config/own-browser";
import { whenAlive } from "@shikanime-studio/config/when-alive";
import { standInForMaps } from "@shikanime-studio/foundation/testings/google-maps";
import * as fc from "fast-check";
import {
  dayFromNow,
  lastMinute,
  makeQuickly,
  person,
  setOwnDate,
} from "../testings/people";
import { studioPerson } from "../testings/studio-people";

/** People who look for each other on the day, each on a phone of their own. */

const PHONE = { width: 390, height: 844 };

const names = fc.uniqueArray(fc.stringMatching(/^[A-Z][a-z]{4,9}$/), {
  minLength: 3,
  maxLength: 3,
  selector: ([initial]) => initial,
});
const degrees = (most: number) => fc.integer({ min: -most, max: most });
const place = fc.record({ lat: degrees(70), lng: degrees(170) });

interface Point {
  lat: number;
  lng: number;
}

/** Some way north of a point: a hundredth of a degree is over a kilometer. */
const north = ({ lat, lng }: Point, hundredths: number): Point => ({
  lat: Number((lat + hundredths / 100).toFixed(4)),
  lng,
});

const onTheDay = (page: Page) =>
  page.getByRole("region", { name: "On the day" });
const map = (page: Page) =>
  page.getByRole("region", { name: "Map of everyone who shares" });
const nobody = (page: Page) =>
  onTheDay(page).getByText("Nobody is sharing where they are.");
const share = (page: Page) =>
  onTheDay(page).getByRole("button", { name: "Share where I am" });

const stand = (page: Page, { lat, lng }: Point) =>
  page.context().setGeolocation({ latitude: lat, longitude: lng, accuracy: 5 });

/** Makes an outing of today, at a place, and gives its link. */
async function outingToday({ page }: Person, title: string, at: Point) {
  await page.route("**/api/places?*", (route) =>
    route.fulfill({
      json: { places: [{ label: "The gate", lat: at.lat, lon: at.lng }] },
    }),
  );
  await makeQuickly(page, title);
  await page.getByRole("button", { name: "Add a place" }).click();
  await page.getByRole("combobox", { name: "Location" }).fill("The gate");
  await page.getByRole("option", { name: "The gate" }).first().click();
  await page.getByRole("button", { name: "Save the place" }).click();
  await expect(
    page.getByRole("button", { name: "Change the place" }),
  ).toBeVisible();
  await setOwnDate(page, dayFromNow(0), lastMinute);
  await page.reload();
  await whenAlive(page);
  return page.url();
}

async function join(page: Page, link: string) {
  await page.goto(link);
  await whenAlive(page);
  await page.getByRole("button", { name: "Join", exact: true }).click();
  await expect(page.getByText("You are coming.")).toBeVisible();
}

/** On a phone that may tell where it is. */
async function onPhone({ page }: Person) {
  await page.setViewportSize(PHONE);
  await page.context().grantPermissions(["geolocation"]);
}

async function outing(browser: Browser) {
  const [hostName = "", friendName = ""] = await generated("names", names);
  const at = await generated("place", place);
  const host = await person(browser, hostName);
  const friend = await person(browser, friendName);
  await onPhone(host);
  await onPhone(friend);
  const link = await outingToday(host, "Lantern walk", at);
  await join(friend.page, link);
  return { host, friend, at, link };
}

test("people see each other move on one map, until they stop", async ({
  browser,
}) => {
  const { host, friend, at, link } = await outing(browser);
  const visitor = await (await ownBrowser(browser)).newPage();
  const pages = [host.page, friend.page, visitor];
  const asked = await Promise.all(pages.map(standInForMaps));
  await visitor.goto(link);
  for (const page of pages) {
    await onTheDay(page).scrollIntoViewIfNeeded();
    await expect(nobody(page)).toBeVisible();
  }
  // Google hears of nobody while there is nobody to show.
  expect(asked).toEqual([[], [], []]);
  await expect(share(visitor)).toHaveCount(0);

  const start = north(at, 3);
  await stand(friend.page, start);
  await share(friend.page).click();
  const pin = ({ name }: Person, { lat, lng }: Point) =>
    `${name.slice(0, 1)}${lat},${lng}`;
  const gate = `${at.lat},${at.lng}`;
  for (const page of pages) {
    await expect(map(page)).toHaveAttribute(
      "data-pin",
      `${gate} ${pin(friend, start)}`,
    );
    await expect(onTheDay(page).getByText("3.3 km away")).toBeVisible();
  }
  await expect(
    onTheDay(friend.page).getByText(`${friend.name} (you)`),
  ).toBeVisible();

  // Each step reaches the others by itself, well before half a minute.
  const next = north(at, 1);
  await stand(friend.page, next);
  for (const page of pages) {
    await expect(map(page)).toHaveAttribute(
      "data-pin",
      `${gate} ${pin(friend, next)}`,
      { timeout: 5000 },
    );
  }

  await stand(host.page, at);
  await share(host.page).click();
  for (const page of pages) {
    await expect(onTheDay(page).getByRole("listitem")).toHaveCount(2);
    await expect(onTheDay(page).getByText(/ · There$/)).toBeVisible();
  }

  await onTheDay(friend.page)
    .getByRole("button", { name: "Stop sharing" })
    .click();
  for (const page of pages) {
    await expect(onTheDay(page).getByRole("listitem")).toHaveCount(1);
    await expect(onTheDay(page).getByText(friend.name)).toHaveCount(0);
  }
});

test("a position goes when its owner leaves the page", async ({ browser }) => {
  const { host, friend, at, link } = await outing(browser);
  await stand(friend.page, at);
  const shared = onTheDay(host.page).getByRole("listitem");
  await onTheDay(host.page).scrollIntoViewIfNeeded();
  const open = async (page: Page) => {
    await page.goto(link);
    await whenAlive(page);
    await share(page).click();
    await expect(shared).toHaveCount(1);
  };

  // To another page of the app, and to another page altogether.
  await open(friend.page);
  await friend.page.getByRole("link", { name: "Home" }).first().click();
  await expect(shared).toHaveCount(0);
  await open(friend.page);
  await friend.page.goto("/new");
  await expect(shared).toHaveCount(0);
  await open(friend.page);
  await friend.page.close();
  await expect(shared).toHaveCount(0);
});

test("nobody shares unaware, and a refusal says why", async ({ browser }) => {
  const { host, friend, at } = await outing(browser);
  const { page } = friend;
  await standInForMaps(page);
  await stand(page, at);
  await share(page).click();
  const strip = page.getByText("You share where you are");
  await expect(onTheDay(page).getByRole("listitem")).toHaveCount(1);
  // What loads above it can have pushed it out of sight.
  await onTheDay(page).scrollIntoViewIfNeeded();
  await expect(strip).toHaveCount(0);
  // Wherever they are on the page, one tap ends it.
  await page.evaluate(() => {
    const { bottom } =
      document
        .querySelector('section[aria-label="On the day"]')
        ?.getBoundingClientRect() ?? document.body.getBoundingClientRect();
    document.body.style.paddingBottom = "200vh";
    window.scrollBy(0, bottom + 200);
  });
  await expect(strip).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(PHONE.width);
  await page.getByRole("button", { name: "Stop sharing" }).last().click();
  await expect(strip).toHaveCount(0);
  await onTheDay(page).scrollIntoViewIfNeeded();
  await expect(nobody(page)).toBeVisible();

  await host.page.context().clearPermissions();
  await share(host.page).click();
  await expect(
    onTheDay(host.page).getByText(
      "The browser was not allowed to tell where you are.",
    ),
  ).toBeVisible();
  await expect(share(host.page)).toBeVisible();
});

test("the others hear in the bell each time someone shares, and who has arrived", async ({
  browser,
}) => {
  test.setTimeout(180_000);
  const [hostName = "", friendName = "", title = ""] = await generated(
    "names",
    names,
  );
  const at = await generated("place", place);
  const phone = { viewport: PHONE, hasTouch: true };
  const host = await studioPerson(browser, hostName);
  const friend = await studioPerson(browser, friendName, phone);
  await onPhone(friend);
  await Promise.all([host.page, friend.page].map(standInForMaps));
  const link = await outingToday(host, title, at);
  await join(friend.page, link);
  const bell = (page: Page) =>
    page.getByRole("banner").getByRole("button", { name: /^Notifications/ });
  const rings = async (page: Page, count: number) => {
    const name =
      count > 0 ? `Notifications: ${String(count)}` : "Notifications";
    await expect(async () => {
      await page.reload();
      await expect(bell(page)).toHaveAccessibleName(name, { timeout: 5000 });
    }).toPass({ timeout: 60_000 });
  };

  await stand(friend.page, north(at, 2));
  await share(friend.page).click();
  await rings(host.page, 1);
  await stand(friend.page, at);
  await rings(host.page, 2);
  // Going away and coming back is not news.
  await stand(friend.page, north(at, 2));
  await expect(onTheDay(friend.page).getByText("2.2 km away")).toBeVisible();
  await stand(friend.page, at);
  await expect(onTheDay(friend.page).getByText(/ · There$/)).toBeVisible();
  await rings(host.page, 2);
  // Whoever stops and begins again says so.
  await onTheDay(friend.page).getByRole("button", { name: "Stop" }).click();
  await share(friend.page).click();
  await rings(host.page, 3);
  await rings(friend.page, 0);

  await whenAlive(host.page);
  await bell(host.page).click();
  const list = host.page.getByRole("dialog", { name: "Notifications" });
  for (const [said, times] of [
    ["Sharing where they are", 1],
    ["Arrived", 2],
  ] as const) {
    const items = list.getByRole("link", { name: new RegExp(said) });
    await expect(items).toHaveCount(times);
    await expect(items.first()).toContainText(`${friendName} · ${title}`);
  }
  await list
    .getByRole("link", { name: /Arrived/ })
    .first()
    .click();
  await expect(host.page).toHaveURL(link);
});
