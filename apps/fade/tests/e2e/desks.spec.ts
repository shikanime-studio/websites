import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import * as fc from "fast-check";
import { button } from "../testings/controls";
import {
  enter,
  fixture,
  openFolder,
  openPhoto,
  photo,
  press,
  search,
  select,
  slider,
  startWorkspace,
  toProjects,
} from "../testings/folder";

/** Several workspaces, each with its photo and its tiles. */

const names = ["_DSC0385.JPG", "_DSC0455.JPG"] as const;
const [first, second] = names;

/** The window with all of them. */
const windowOf = (page: Page) =>
  page.getByRole("dialog", { name: "Workspaces" });
const card = (page: Page, name: string) =>
  windowOf(page).getByRole("checkbox", { name, exact: true });
const cards = (page: Page) => windowOf(page).getByRole("checkbox");
const openAll = (page: Page) => button(page, "Workspaces").click();
const closeAll = async (page: Page) => {
  await page.keyboard.press("Escape");
  await expect(windowOf(page)).toHaveCount(0);
};
const close = (page: Page, name: string) =>
  windowOf(page)
    .getByRole("button", { name: `Close ${name}`, exact: true })
    .first()
    .click();
const panel = (page: Page, name: string) =>
  page.getByRole("region", { name, exact: true }).first();

/** What is in front in each layout that comes with Fade, but the preview. */
const InFront = {
  Simple: ["Edit"],
  Choosing: ["Filter", "Info"],
  Color: ["Edit", "Waveform", "Vectorscope", "Steps"],
  Export: ["Export"],
} as const satisfies Record<string, readonly string[]>;

test.beforeEach(async ({ page, hasTouch }) => {
  await openFolder(page, names.map(fixture));
  // A phone opens its tools from a row under the photo.
  await (hasTouch ? openPhoto(page) : enter(page, "Color"));
  await expect(photo(page, first)).toBeVisible();
});

test("a workspace keeps its photo and its tiles, while others change", async ({
  page,
}) => {
  await startWorkspace(page, "Color");
  await expect(panel(page, "Vectorscope")).toBeVisible();
  await expect(photo(page, first)).toBeVisible();
  await select(page, second);
  await press(page, "Exposure", "ArrowRight", 2);

  // One press goes back to the one before, and another one comes here again.
  await page.keyboard.press("Alt+l");
  await expect(photo(page, first)).toBeVisible();
  await expect(panel(page, "Vectorscope")).toHaveCount(0);
  await page.keyboard.press("Alt+l");
  await expect(photo(page, second)).toBeVisible();
  await expect(panel(page, "Vectorscope")).toBeVisible();
  await expect(slider(page, "Exposure")).toHaveAttribute(
    "aria-valuenow",
    "0.1",
  );

  // Both are there after a refresh, at the one in the address.
  await page.reload();
  await expect(photo(page, second)).toBeVisible();
  await expect(panel(page, "Vectorscope")).toBeVisible();
  await openAll(page);
  await expect(cards(page)).toHaveCount(2);
  await cards(page).first().click({ force: true });
  await expect(photo(page, first)).toBeVisible();
  await expect(panel(page, "Vectorscope")).toHaveCount(0);
});

test("a held key steps through them, and lets go of one", async ({ page }) => {
  const list = page.getByRole("list", { name: "Workspaces" });
  const wanted = list.locator("[aria-current=true]");
  await startWorkspace(page, "Color");
  await page.keyboard.down("Alt");
  await page.keyboard.press("l");
  await expect(list.getByRole("listitem")).toHaveCount(2);
  await expect(wanted).toHaveCount(1);
  // Escape leaves everything as it is.
  await page.keyboard.press("Escape");
  await expect(list).toHaveCount(0);
  await page.keyboard.up("Alt");
  await expect(panel(page, "Vectorscope")).toBeVisible();
});

test("one gets a name, and closing it leads to the one before", async ({
  page,
}) => {
  const [name] = await generated(
    "the name of a workspace",
    fc.tuple(fc.stringMatching(/^[A-Z][a-z]{4,12}$/)),
  );
  await startWorkspace(page, "Color");
  await openAll(page);
  const before = (await cards(page).first().getAttribute("aria-label"))!;
  const started = `${before}, Color`;
  await windowOf(page).getByText(started, { exact: true }).last().dblclick();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.type(name);
  await page.keyboard.press("Enter");
  await expect(card(page, name)).toBeChecked();
  await closeAll(page);

  // The search knows it by its name.
  await page.keyboard.press("Alt+l");
  await expect(panel(page, "Vectorscope")).toHaveCount(0);
  await search(page, `Go to ${name}`);
  await expect(panel(page, "Vectorscope")).toBeVisible();

  await openAll(page);
  await close(page, name);
  await expect(cards(page)).toHaveCount(1);
  await closeAll(page);
  await expect(panel(page, "Vectorscope")).toHaveCount(0);
  await expect(photo(page, first)).toBeVisible();

  // Without any, there are the projects.
  await openAll(page);
  await close(page, before);
  await expect(page).toHaveURL(/\/$/);
});

test("a project opens in the workspace that has it", async ({ page }) => {
  await startWorkspace(page, "Color");
  const { searchParams } = new URL(page.url());
  await toProjects(page);
  await page
    .getByRole("button", { name: /^Open / })
    .first()
    .click();
  await expect(panel(page, "Vectorscope")).toBeVisible();
  expect(new URL(page.url()).searchParams.get("desk")).toBe(
    searchParams.get("desk"),
  );
});

test("one starts with the tiles for some kind of work", async ({ page }) => {
  const order = await generated(
    "the order they are started in",
    fc.shuffledSubarray(Object.entries(InFront), { minLength: 4 }),
  );
  for (const [start, inFront] of order) {
    await startWorkspace(page, start);
    for (const of of inFront) await expect(panel(page, of)).toBeVisible();
    await expect(page.locator("[data-panel]")).toHaveCount(inFront.length + 1);
  }
  await openAll(page);
  await expect(cards(page)).toHaveCount(order.length + 1);
  await closeAll(page);

  // A phone on its side has room for two of them, and scrolls to the rest.
  await page.setViewportSize({ width: 844, height: 390 });
  await openAll(page);
  const starts = windowOf(page).getByRole("list", {
    name: "Same photos, other panels",
  });
  await starts.scrollIntoViewIfNeeded();
  await expect(starts.getByText("Simple")).toBeVisible();
  await expect(starts.getByText("Color")).toHaveCount(0);
  const box = (await windowOf(page).boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(844);
  expect(box.y + box.height).toBeLessThanOrEqual(390);
});

test("one moves to a window of its own, and the other stays here", async ({
  page,
}) => {
  await startWorkspace(page, "Color");
  await openAll(page);
  const opening = page.waitForEvent("popup");
  await windowOf(page)
    .getByRole("button", { name: /^Open .*, Color in its own window$/ })
    .click();
  const other = await opening;
  await expect(photo(other, first)).toBeVisible();
  await expect(panel(other, "Vectorscope")).toBeVisible();
  await expect(panel(page, "Vectorscope")).toHaveCount(0);

  // Each goes on by itself, and edits show in both.
  await select(other, second);
  await press(other, "Exposure", "ArrowRight", 2);
  await expect(photo(page, first)).toBeVisible();
  await select(page, second);
  await expect(slider(page, "Exposure")).toHaveAttribute(
    "aria-valuenow",
    "0.1",
  );
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 360, height: 740 }, hasTouch: true });

  test("what is open is a tap away from the projects", async ({ page }) => {
    await toProjects(page);
    const open = page.getByRole("region", { name: "Open", exact: true });
    await expect(open.getByRole("listitem")).toHaveCount(1);
    // Nobody was at its photos since this page was loaded.
    await page.reload();
    await expect(open.locator("img")).toBeVisible();
    await open.getByRole("button", { name: /^Go to / }).tap();
    await expect(photo(page, first)).toBeVisible();

    await toProjects(page);
    await open.getByRole("button", { name: /^Close / }).tap();
    await expect(open).toHaveCount(0);
    await expect(page).toHaveURL(/\/$/);
  });
});
