import type { Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { troubleWith } from "@shikanime-studio/config/attention";
import { Record } from "effect";
import {
  addStep,
  colorsAt,
  enter,
  fixture,
  leavePlugins,
  openFolder,
  openPlugins,
  photo,
  picture,
  press,
  settled,
  slider,
} from "../testings/folder";

/**
 * Masks of the people in a photo, found by the model itself. The photo is NASA's
 * portrait of Eileen Collins, next to its mirror image: two people, of whom it
 * is known where they are.
 */

const two = fixture("two-people.jpg");
const { name } = two;

/** Someone's hair and face, and the wall between them. */
const Places = {
  leftHair: [0.215, 0.09],
  leftFace: [0.22, 0.22],
  rightHair: [0.785, 0.09],
  rightFace: [0.78, 0.22],
  wall: [0.34, 0.05],
} as const;
type Lightness = Record.ReadonlyRecord<keyof typeof Places, number>;

/** How much lighter each place is than it was, in steps of 255. */
async function changes(page: Page, before: Lightness): Promise<Lightness> {
  const now = await lightness(page);
  return Record.map(before, (was, place) => Math.round(now[place] - was));
}
async function lightness(page: Page): Promise<Lightness> {
  const names = Object.keys(Places);
  const colors = await colorsAt(page, name, Object.values(Places));
  return Record.map(
    Places,
    (_, place) => colors[names.indexOf(place)]!.reduce((a, b) => a + b) / 3,
  );
}

const people = (page: Page) =>
  page.getByRole("group", { name: "People", exact: true });

const Parts = [
  "Face",
  "Body skin",
  "Hair",
  "Clothes",
  "Belongings",
  "Backdrop",
];

/** Asks for these parts, and no others. */
async function choose(page: Page, parts: readonly string[]) {
  for (const part of Parts) {
    const box = people(page).getByRole("checkbox", { name: part, exact: true });
    if ((await box.isChecked()) !== parts.includes(part)) await box.click();
    await expect(box).toBeChecked({ checked: parts.includes(part) });
  }
}

async function choosePerson(page: Page, label: string) {
  await people(page).getByRole("combobox", { name: "Who" }).click();
  await page.getByRole("option", { name: label, exact: true }).click();
}

/** What Fade says about looking for them, until it has found them. */
const said = (page: Page) => people(page).getByRole("status").first();
const found = (page: Page) => expect(said(page)).toHaveCount(0);

test("a step changes only the parts of the person it is for", async ({
  page,
}) => {
  const hosts = new Set<string>();
  page.on("request", (request) => {
    if (request.url().startsWith("http"))
      hosts.add(new URL(request.url()).host);
  });
  await openFolder(page, [two]);
  await enter(page, "Color");
  await settled(page, name);
  const before = await lightness(page);

  await addStep(page, "People");
  await found(page);
  await choosePerson(page, "Person 2, from the left");
  await choose(page, ["Hair"]);
  await press(page, "Exposure", "ArrowRight", 25);
  await expect
    .poll(async () => (await changes(page, before)).rightHair)
    .toBeGreaterThan(20);
  await settled(page, name);
  const own = await changes(page, before);
  for (const place of ["leftHair", "leftFace", "rightFace", "wall"] as const) {
    expect(Math.abs(own[place]), place).toBeLessThan(10);
  }

  // Everyone else, and all that is behind them.
  await people(page).scrollIntoViewIfNeeded();
  await page.getByRole("switch", { name: "Invert mask" }).click();
  await expect
    .poll(async () => (await changes(page, before)).wall)
    .toBeGreaterThan(20);
  await settled(page, name);
  const others = await changes(page, before);
  expect(others.leftHair).toBeGreaterThan(20);
  expect(others.rightFace).toBeGreaterThan(10);
  expect(Math.abs(others.rightHair)).toBeLessThan(10);

  // The photo and who is in it stay between this browser and Fade.
  const strangers = [...hosts].filter(
    (host) =>
      !host.startsWith("localhost") && !host.endsWith(".shikanime.studio"),
  );
  expect(strangers).toEqual([]);

  // It is found again the next time, also without a network for the model.
  const last = await settled(page, name);
  await page.route("**/api/models/*", (route) => route.abort());
  await page.reload();
  await expect(photo(page, name)).toBeVisible();
  await expect.poll(() => picture(page, name)).toBe(last);
});

test("an export has the mask, and says so when it can't have it", async ({
  page,
}) => {
  await openFolder(page, [two]);
  await enter(page, "Color");
  await page.route("**/api/models/*", (route) => route.abort());
  await addStep(page, "People");
  await expect(said(page)).toContainText("could not be downloaded");
  await choose(page, ["Backdrop"]);
  await press(page, "Exposure", "Home");

  await page.evaluate(() => {
    Reflect.deleteProperty(window, "showSaveFilePicker");
    Reflect.deleteProperty(Window.prototype, "showSaveFilePicker");
  });
  const tools = page.getByRole("group", { name: "Export tools" });
  const exportPhoto = tools.getByRole("button", { name: "This device" });
  await enter(page, "Export");
  await exportPhoto.click();
  await expect(tools.getByText("could not be downloaded")).toBeVisible();
  await enter(page, "Color");

  await page.unroute("**/api/models/*");
  await people(page).getByRole("button", { name: "Try again" }).click();
  await found(page);
  await enter(page, "Export");
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    exportPhoto.click(),
  ]);
  const base64 = await readFile(await download.path(), "base64");
  const [wall, face] = await page.evaluate(
    async ({ data, places }) => {
      const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
      const bitmap = await createImageBitmap(new Blob([bytes]));
      const { width, height } = bitmap;
      const context = new OffscreenCanvas(width, height).getContext("2d")!;
      context.drawImage(bitmap, 0, 0);
      return places.map(([x, y]) => {
        const at = [Math.floor(x * width), Math.floor(y * height)] as const;
        return context.getImageData(...at, 1, 1).data[0]!;
      });
    },
    { data: base64, places: [Places.wall, Places.leftFace] },
  );
  expect(wall).toBeLessThan(80);
  expect(face).toBeGreaterThan(90);
});

test("it can be switched off, and says so where it is missed", async ({
  page,
}) => {
  await openFolder(page, [two]);
  await enter(page, "Color");
  const original = await settled(page, name);
  const { leftFace: before } = await lightness(page);
  await addStep(page, "People");
  await found(page);
  await press(page, "Exposure", "Home");
  // Not only another picture: a new mask is shown in red before it has edits.
  await expect
    .poll(async () => (await lightness(page)).leftFace)
    .toBeLessThan(before / 4);
  const dark = await settled(page, name);

  await openPlugins(page);
  await page.getByRole("switch", { name: "People", exact: true }).click();
  await leavePlugins(page);
  await expect.poll(() => picture(page, name)).toBe(original);
  await expect(said(page)).toContainText("switched off");
  await expect(people(page).getByRole("combobox")).toBeDisabled();
  await expect(
    people(page).getByRole("checkbox", { name: "Hair", exact: true }),
  ).toBeDisabled();
  const told = await troubleWith(page, "This photo uses");
  await told.getByRole("button", { name: "Switch on" }).click();
  await expect.poll(() => picture(page, name)).toBe(dark);
});

test.describe("on a phone", () => {
  test.use({
    viewport: { width: 390, height: 700 },
    hasTouch: true,
    isMobile: true,
  });

  test("people can be picked with a thumb", async ({ page }) => {
    await openFolder(page, [two]);
    await page
      .getByRole("navigation", { name: "Workspaces" })
      .getByRole("button", { name: "Color" })
      .tap();
    await expect(slider(page, "Exposure")).toBeVisible();
    await addStep(page, "People");
    await found(page);
    await people(page)
      .getByRole("checkbox", { name: "Hair", exact: true })
      .tap();
    await expect(
      people(page).getByRole("checkbox", { name: "Hair", exact: true }),
    ).not.toBeChecked();
    const width = await page.evaluate(
      () => document.documentElement.scrollWidth,
    );
    expect(width).toBe(390);
  });
});
