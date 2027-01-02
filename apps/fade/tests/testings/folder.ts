import type { Locator, Page } from "@playwright/test";
import { Buffer } from "node:buffer";
import { readFileSync } from "node:fs";
import { expect } from "@playwright/test";
import {
  openSection,
  openSettings as openSharedSettings,
} from "@shikanime-studio/config/settings-page";

/** What every test does first: make a project of a folder, and look at it. */

export interface FolderFile {
  readonly name: string;
  readonly bytes: Uint8Array;
}

export const fixture = (name: string): FolderFile => ({
  name,
  bytes: readFileSync(new URL(`../e2e/fixtures/${name}`, import.meta.url)),
});

/** The photo as the user sees it, once it is drawn. */
export const photo = (page: Page, name: string) =>
  page.locator(`canvas[aria-label="${name}"]`);

/**
 * How many pixels the drawing of a photo has beyond its place. At first it can
 * be drawn for the window, before it is known how much room there is.
 */
const largerThanItsPlace = (canvas: Locator) =>
  canvas.evaluate((element) => {
    const drawn = element as HTMLCanvasElement;
    const { width, height } = drawn.getBoundingClientRect();
    return Math.max(
      drawn.width - width * devicePixelRatio,
      drawn.height - height * devicePixelRatio,
    );
  });

/** By how many pixels a drawing that fits its place can be larger. */
const Rounding = 2;

/** Where a photo shows, and is drawn for its place: its colors stay then. */
async function shownInPlace(page: Page, name: string) {
  const canvas = photo(page, name);
  await expect(canvas).toBeVisible({ timeout: 60000 });
  await expect.poll(() => largerThanItsPlace(canvas)).toBeLessThan(Rounding);
}

/** From now on, the folder picker answers with a folder of these files. */
export const answerFolder = (
  page: Page,
  name: string,
  files: readonly FolderFile[],
) =>
  page.evaluate(prepareFolder, {
    name,
    entries: files.map(({ name, bytes }) => ({
      name,
      base64: Buffer.from(bytes).toString("base64"),
    })),
  });

type Source = "Folder" | "Photos" | "Drive" | "Another device" | "Camera";

/** A place of the menu under "New project", which may be open already. */
export async function sourceItem(page: Page, source: Source) {
  const item = page.getByRole("menuitem", { name: source });
  const key = page.getByRole("button", { name: "New project" });
  await expect(key).toBeVisible();
  if ((await key.getAttribute("aria-expanded")) !== "true") await key.click();
  await expect(item).toBeVisible();
  return item;
}

/** Makes a project of what is there. It opens with all its photos. */
export const newProject = async (page: Page, source: Source) =>
  (await sourceItem(page, source)).click({ timeout: 20_000 });

/** Calls a project something else, on the page of projects. */
export async function renameProject(page: Page, from: string, to: string) {
  // The one that was worked on last comes first.
  await page
    .getByRole("button", { name: `More for ${from}` })
    .first()
    .click();
  await page.getByRole("menuitem", { name: "Rename" }).click();
  await page.getByRole("textbox", { name: "Name" }).fill(to);
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("article", { name: to, exact: true }),
  ).toBeVisible();
}

/** What the address says of the project that is open, whichever that is. */
export const expectPlace = (page: Page, middle: "all" | "one" = "one") =>
  expect
    .poll(() => {
      const { pathname, searchParams } = new URL(page.url());
      return [pathname.split("/")[1], searchParams.get("photos") ?? "one"];
    })
    .toEqual(["project", middle]);

/** The project that is open, at another of its places. */
export async function goToPlace(page: Page, workspace: string) {
  const { pathname } = new URL(page.url());
  await page.goto(`${pathname}?workspace=${workspace}`);
}

const anyPhoto = /^Select /;
const AnyView = /^(All|Picked|Rejected|Edited) \d+$/;

/** All photos in the middle. */
export const allPhotos = (page: Page) =>
  page.getByRole("group", { name: "All photos" });

/** The pages of Fade, at the foot of a phone. */
export const pageTab = (page: Page, name: string) =>
  page
    .getByRole("navigation", { name: "Fade on a phone" })
    .getByRole("link", { name });

/** In the header, and on a phone at the foot of every page. */
export const backToPhotos = (page: Page) =>
  page.getByRole("link", { name: "Photos", exact: true });

/** What is done with all photos, and not under one of them. */
const isForAll = (workspace: string) => workspace === "Library";

/** Goes to all photos from the one that is open, in the same layout. */
export async function toAllPhotos(page: Page) {
  await page.getByRole("button", { name: "All photos", exact: true }).click();
  await expect(allPhotos(page)).toBeVisible();
}

/** Opens a photo among all, or the ticked ones, as the page has it then. */
export async function openPhoto(page: Page, name?: string) {
  const all = allPhotos(page);
  const one = page.getByRole("button", { name: "All photos", exact: true });
  await expect(all.or(one).first()).toBeVisible();
  if (await one.isVisible()) return;
  const ticked = page
    .getByRole("group", { name: "Chosen photos" })
    .getByRole("button", { name: "Open", exact: true });
  const photos = all.getByRole("button", { name: anyPhoto });
  const current = all.locator("button[aria-current=true]");
  if (name !== undefined) {
    await all.getByRole("button", { name: `Select ${name}` }).click();
  } else if (await ticked.isVisible()) await ticked.click();
  else if ((await current.count()) > 0) await current.click();
  else await photos.first().click();
  await expect(one).toBeVisible();
}

/** All photos, or a group of tools under one or the ticked, on a phone. */
export async function openOnPhone(page: Page, workspace: string) {
  if (isForAll(workspace)) return pageTab(page, "Photos").click();
  const tools = page
    .getByRole("navigation", { name: "Workspaces" })
    .getByRole("button", { name: workspace });
  if (!(await tools.isVisible())) await openPhoto(page);
  await tools.click();
}

/** Looks at the first photo of the project that was just made. */
export async function startProject(page: Page) {
  await expectPlace(page, "all");
  await openPhoto(page);
}

/**
 * Answer the folder picker with a real directory that holds these files, make a
 * project of it, and wait for the first of them, a photo, to be drawn.
 *
 * A new dev server compiles the app on its first load, and may reload the page
 * in the middle of it, so this can start over. The reload takes the answer of
 * the picker with it, so nothing in here may wait without an end.
 */
export async function openFolder(
  page: Page,
  files: readonly FolderFile[],
  workspace?: string,
) {
  await expect(async () => {
    await page.goto("/?new=true");
    await answerFolder(page, "shoot", files);
    await newProject(page, "Folder");
    await startProject(page);
    if (workspace !== undefined) await goToPlace(page, workspace);
    await shownInPlace(page, files[0]!.name);
  }).toPass({ timeout: 120000 });
}

async function prepareFolder({
  name,
  entries,
}: {
  name: string;
  entries: Array<{ name: string; base64: string }>;
}) {
  const root = await navigator.storage.getDirectory();
  const folder = await root.getDirectoryHandle(name, { create: true });
  for (const { name, base64 } of entries) {
    const handle = await folder.getFileHandle(name, { create: true });
    // Left alone on a reload: a photo is recognised by its date and size.
    if ((await handle.getFile()).size > 0) continue;
    const writable = await handle.createWritable();
    await writable.write(Uint8Array.from(atob(base64), (c) => c.charCodeAt(0)));
    await writable.close();
  }
  (window as any).showDirectoryPicker = async () => folder;
}

/** Saves a file in two parts, as the program of a camera does. */
export const saveIn = (
  page: Page,
  folder: string,
  { name, bytes }: FolderFile,
) =>
  page.evaluate(
    async ({ folder, name, base64 }) => {
      const root = await navigator.storage.getDirectory();
      const into = await root.getDirectoryHandle(folder);
      const file = await into.getFileHandle(name, { create: true });
      const all = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
      const half = Math.floor(all.length / 2);
      for (const [start, end] of [
        [0, half],
        [half, all.length],
      ] as const) {
        const writable = await file.createWritable({ keepExistingData: true });
        await writable.write({
          ...{ type: "write", position: start },
          data: all.slice(start, end),
        });
        await writable.close();
      }
    },
    { folder, name, base64: Buffer.from(bytes).toString("base64") },
  );

/** Press a button that asks for a file, and answer with this one. */
export async function chooseFile(
  page: Page,
  button: string,
  { name, bytes }: FolderFile,
) {
  const [chooser] = await Promise.all([
    page.waitForEvent("filechooser", { timeout: 30_000 }),
    page.getByRole("button", { name: button }).click(),
  ]);
  const mimeType = "application/octet-stream";
  await chooser.setFiles({ name, mimeType, buffer: Buffer.from(bytes) });
}

export type Workspace =
  | "Library"
  | "Crop"
  | "Color"
  | "People"
  | "Repair"
  | "Effects"
  | "Export";

/**
 * Go to other tools, in a window that is wide enough for panels: those for all
 * photos, or those for one that is open then.
 */
export async function enter(page: Page, workspace: Workspace) {
  if (!new URL(page.url()).pathname.startsWith("/project/"))
    await backToPhotos(page).click();
  if (isForAll(workspace)) {
    const all = allPhotos(page);
    const one = page.getByRole("button", { name: "All photos", exact: true });
    await expect(all.or(one).first()).toBeVisible();
    if (await one.isVisible()) await toAllPhotos(page);
    return;
  }
  await openPhoto(page);
  if (workspace === "Export") await openPanel(page, "Export");
  else await openGroup(page, workspace);
}

/** Takes one of the layouts, around what the middle shows. */
export async function takeLayout(page: Page, name: string) {
  await page.getByRole("button", { name: "Layouts", exact: true }).click();
  const list = page.getByRole("dialog", { name: "Layouts" });
  await list.getByText(name, { exact: true }).click();
  await expect(list).toHaveCount(0);
}

/** What a phone shows of the photo and the project, under those of Library. */
export async function openDetails(page: Page) {
  const button = page.getByRole("button", { name: "Details", exact: true });
  await expect(button).toBeVisible();
  if ((await button.getAttribute("aria-expanded")) === "false") {
    await button.click();
  }
  await expect(button).toHaveAttribute("aria-expanded", "true");
}

/** A panel, once it is in front of those that it shares a space with. */
export async function openPanel(page: Page, name: string) {
  // What is in it can have the same name.
  const panel = page.getByRole("region", { name, exact: true }).first();
  const closed = page
    .getByRole("tab", { name, exact: true })
    .or(page.getByRole("button", { name: `Show ${name}`, exact: true }));
  await expect(panel.or(closed).first()).toBeVisible();
  if (!(await panel.isVisible())) await closed.first().click();
  await expect(panel).toBeVisible();
  return panel;
}

/** Where to ask for an edit: a panel, or on a phone a bar under the photo. */
export async function openAsk(page: Page) {
  const key = page
    .getByRole("navigation", { name: "Workspaces" })
    .getByRole("button", { name: "Ask", exact: true });
  const tabs = page.getByRole("navigation", { name: "Fade on a phone" });
  if (await tabs.isVisible()) await key.click();
  else await openPanel(page, "Ask");
}

/** The Library, with one of its panels open beside the photos. */
export async function enterLibrary(page: Page, name: string) {
  await enter(page, "Library");
  return openPanel(page, name);
}

/** Choose a photo, or leave it out again. A press on it would open it. */
export const tick = (page: Page, name: string) =>
  page.getByRole("checkbox", { name: `Choose ${name}`, exact: true }).click();

/** What is behind the dots of the bar for the ticked photos. */
export async function withChosen(page: Page, name: string | RegExp) {
  await page
    .getByRole("button", { name: "More for the chosen photos" })
    .click();
  await page.getByRole("menuitem", { name }).click();
}

/** One more folder for the project that is open in Library. */
export async function addFolder(page: Page) {
  await page.getByRole("button", { name: "Add photos" }).click();
  await page
    .getByRole("dialog", { name: "Add photos" })
    .getByRole("button", { name: "Choose a folder" })
    .click();
}

/** What opens a group of tools in Edit. */
export const groupTab = (page: Page, name: string) =>
  page.getByRole("tab", { name, exact: true });

/** The tools of a group, in Edit or in a panel of their own. */
export const groupTools = (page: Page, name: string) =>
  page.getByRole("group", { name, exact: true }).first();

/** The watermark, in what the export is set with. */
export async function openWatermark(page: Page) {
  const title = page
    .getByRole("group", { name: "Export tools" })
    .getByRole("button", { name: "Watermark", exact: true });
  if ((await title.getAttribute("aria-expanded")) === "false")
    await title.click();
  await expect(title).toHaveAttribute("aria-expanded", "true");
}

/** What opens the menu of all photos, or only some of them. */
export const viewsKey = (page: Page) =>
  page
    .getByRole("group", { name: "Filter and add" })
    .getByRole("button", { name: AnyView });

/** All photos, or only some of them, as the menu over them has it. */
export async function chooseView(page: Page, name: string) {
  await viewsKey(page).click();
  await page
    .getByRole("menuitemradio", { name: new RegExp(`^${name} \\d+$`) })
    .click();
}

/** The button that folds and unfolds a tool, which it is dragged by as well. */
export const toolButton = (page: Page, name: string) =>
  page
    .locator(".group\\/tool")
    .getByRole("button", { name, exact: true })
    .first();

export async function unfold(page: Page, tool: string) {
  const button = toolButton(page, tool);
  if ((await button.getAttribute("aria-expanded")) === "false") {
    await button.click();
  }
  await expect(button).toHaveAttribute("aria-expanded", "true");
}

/** Open a group, with all that its tools can do in sight. */
async function openGroup(page: Page, name: string) {
  const tools = groupTools(page, name);
  await expect(tools.or(groupTab(page, name)).first()).toBeVisible();
  // One that is open already takes up again what it works with.
  if (await groupTab(page, name).isVisible())
    await groupTab(page, name).click();
  await expect(tools).toBeVisible();
  const folded = tools
    .locator("[data-tool]")
    .locator(
      "button[aria-expanded=false]:not([aria-haspopup]):has(svg.lucide)",
    );
  while ((await folded.count()) > 0) await folded.first().click();
}

/**
 * Opens a photo. The row only has those near the screen, so it is scrolled until
 * the photo is there. It may still be on its way to the open one meanwhile.
 */
export const select = (page: Page, name: string) =>
  expect(async () => {
    const key = page.getByRole("button", { name: `Select ${name}` });
    if (!(await key.isVisible())) await scrollRow(page);
    await key.click({ timeout: 3000 });
  }).toPass();

/** Scrolls the row of photos by its width, as with a wheel, and round again. */
async function scrollRow(page: Page) {
  const row = page.getByRole("group", { name: "Filmstrip", exact: true });
  if (!(await row.isVisible())) return;
  const { by, isAtEnd, all } = await row.evaluate(
    ({ scrollLeft, clientWidth, scrollWidth }) => ({
      by: clientWidth,
      isAtEnd: scrollLeft + clientWidth >= scrollWidth - 1,
      all: scrollWidth,
    }),
  );
  await row.hover();
  await page.mouse.wheel(isAtEnd ? -all : by, 0);
}

export type Color = readonly [number, number, number];

/** The colors on screen at fractions of the photo's width and height. */
export const colorsAt = (
  page: Page,
  name: string,
  points: ReadonlyArray<readonly [number, number]>,
): Promise<Color[]> =>
  photo(page, name).evaluate((element, places) => {
    const canvas = element as HTMLCanvasElement;
    const context = canvas.getContext("2d")!;
    return places.map(([x, y]) => {
      const { data } = context.getImageData(
        Math.floor(x * (canvas.width - 1)),
        Math.floor(y * (canvas.height - 1)),
        1,
        1,
      );
      return [data[0]!, data[1]!, data[2]!] as const;
    });
  }, points);

/** All that is on screen of the photo, as a short text. */
export const picture = (page: Page, name: string) =>
  photo(page, name).evaluate(async (element) => {
    const canvas = element as HTMLCanvasElement;
    const { data } = canvas
      .getContext("2d")!
      .getImageData(0, 0, canvas.width, canvas.height);
    const hash = await crypto.subtle.digest("SHA-256", data);
    return [canvas.width, canvas.height, ...new Uint8Array(hash)].join(",");
  });

/** Whether a photo is being drawn, and a better or smaller one is to follow. */
async function isToFollow(page: Page, name: string) {
  const canvas = photo(page, name);
  return (
    (await page.locator("[data-drawing]").count()) > 0 ||
    (await largerThanItsPlace(canvas)) >= Rounding ||
    (await canvas.evaluate((element) => !!element.closest("[data-rough]")))
  );
}

/**
 * What is shown once the frames of the last change have all arrived, and the
 * photo is drawn for the place it has by then.
 */
export async function settled(page: Page, name: string) {
  let last = await picture(page, name);
  await expect
    .poll(
      async () => {
        const before = last;
        // Asked first: a better drawing may come between the two.
        const isUnfinished = await isToFollow(page, name);
        last = await picture(page, name);
        return last === before && !isUnfinished;
      },
      // People are found first, and a fine drawing comes after a quick one.
      { intervals: [300], timeout: 120000 },
    )
    .toBe(true);
  return last;
}

/** In how many parts a photo is compared, across and down. */
const PartsAcross = 4;

/** How light each part of a photo is, which is alike at every size. */
async function partsOf(page: Page, name: string) {
  await settled(page, name);
  return photo(page, name).evaluate((element, parts) => {
    const { width, height } = element as HTMLCanvasElement;
    const context = (element as HTMLCanvasElement).getContext("2d")!;
    const [across, down] = [width / parts, height / parts].map(Math.floor);
    return Array.from({ length: parts ** 2 }, (_, part) => {
      const left = Math.round(((part % parts) * width) / parts);
      const top = Math.round((Math.floor(part / parts) * height) / parts);
      const { data } = context.getImageData(left, top, across!, down!);
      const colors = data.filter((_, at) => at % 4 < 3);
      return colors.reduce((sum, value) => sum + value, 0) / colors.length;
    });
  }, PartsAcross);
}

/** Up to this, out of 255, two sizes of a photo differ by themselves. */
export const SizesDiffer = 4;

/** Tells how far a photo is from how it looks now, also at another size. */
export async function lookOf(page: Page, name: string) {
  const before = await partsOf(page, name);
  return async () => {
    const now = await partsOf(page, name);
    return Math.max(...now.map((value, at) => Math.abs(value - before[at]!)));
  };
}

export const slider = (page: Page, name: string) =>
  page.getByRole("slider", { name, exact: true });

const ToolsOfAny = /tools$/;

/** Move a slider by keyboard, as far as it goes or a number of steps. */
export async function press(
  page: Page,
  name: string,
  key: "Home" | "End" | "ArrowLeft" | "ArrowRight",
  times = 1,
) {
  // The edits of a photo that was just selected may still be loading.
  await expect(
    page.getByRole("group", { name: ToolsOfAny }).last(),
  ).toHaveAttribute("aria-busy", "false");
  const thumb = slider(page, name);
  await thumb.focus();
  for (let i = 0; i < times; i++) await thumb.press(key);
  return thumb;
}

/** A list that is opened to choose from, such as the format of an export. */
export const list = (page: Page, name: string) =>
  page.getByRole("combobox", { name, exact: true });

/** Chooses one from a list, by its name without what is said of it below. */
export async function choose(page: Page, name: string, option: string) {
  await list(page, name).click();
  await page
    .getByRole("option")
    .filter({ has: page.getByText(option, { exact: true }) })
    .click();
}

export const versions = (page: Page) =>
  page
    .getByRole("list", { name: "Versions", exact: true })
    // What changed in each is a list too.
    .locator("> li");

const Parts = [
  ...["Whole photo", "Linear gradient", "Radial gradient", "Brush"],
  ...["People", "Color range", "Fill"],
];

const Cosplay = [
  ...["Fix wig shine", "Remove loose strands", "Blend the hairline"],
  ...["Soften creases in clothes", "Relight the scene"],
];

const Makeup = [
  ...["Add lip color", "Add blush", "Add contour"],
  ...["Add eye shadow", "Add eyeliner", "Fill in eyebrows"],
  "Change eye color",
];

const Backdrop = [
  ...["Change the backdrop", "Blur the backdrop"],
  "Soften creases in the backdrop",
];

/** The list of the menu of steps that one is in. */
function listOf(name: string) {
  if (Cosplay.includes(name)) return "Cosplay";
  if (Backdrop.includes(name)) return "Backdrop";
  return Makeup.includes(name) ? "Makeup" : "Retouch people";
}

/**
 * Opens the list of the menu of steps that one is in. The pointer opens it by
 * itself, and a click over half a second later shuts it, as on a slow machine.
 */
export async function openRetouches(page: Page, name: string) {
  const retouch = page.getByRole("menuitem", { name, exact: true });
  const group = listOf(name);
  await expect(async () => {
    if (!(await retouch.isVisible())) {
      await page
        .getByRole("menuitem", { name: group, exact: true })
        .click({ timeout: 5000 });
    }
    await expect(retouch).toBeVisible({ timeout: 2000 });
  }).toPass();
}

/** A branch without a step has a place for one, as the end of the graph has. */
export const EmptyBranch = "Empty branch: Add step";

/** A step for the photo or a part of it, or a retouch, which is one press further. */
export async function addStep(page: Page, name: string, place = "Add step") {
  const item = (label: string) =>
    page.getByRole("menuitem", { name: label, exact: true });
  await page.getByRole("button", { name: place, exact: true }).click();
  if (!Parts.includes(name)) {
    await openRetouches(page, name);
  }
  await item(name).click();
}

/** A finger that stays on this for a moment, and lifts there. */
export async function hold(page: Page, on: Locator) {
  await on.scrollIntoViewIfNeeded();
  // What still glides would take the finger for one that goes on scrolling.
  let last = Number.NaN;
  await expect
    .poll(
      async () => {
        const [now, was] = [(await on.boundingBox())!.x, last];
        last = now;
        return now === was;
      },
      { intervals: [300] },
    )
    .toBe(true);
  const { x, y, width, height } = (await on.boundingBox())!;
  const seen = page.viewportSize()!.width;
  const [left, right] = [Math.max(x, 0), Math.min(x + width, seen)];
  const client = await page.context().newCDPSession(page);
  await client.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x: (left + right) / 2, y: y + height / 2 }],
  });
  await page.waitForTimeout(450);
  await client.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
}

/** What the menu of the chosen step does with it. */
export async function changeStep(page: Page, name: string) {
  const chosen = page
    .getByRole("list", { name: "Graph" })
    .locator("[aria-pressed=true]");
  const hasMouse = await page.evaluate(() => matchMedia("(hover)").matches);
  if (hasMouse) await chosen.click({ button: "right" });
  else await hold(page, chosen);
  await page.getByRole("menuitem", { name, exact: true }).click();
}

/** The logo, which leads there on every page and in every window. */
export async function toProjects(page: Page) {
  await page
    .getByRole("banner")
    .getByRole("link", { name: "Fade", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Projects", exact: true }),
  ).toBeVisible();
}

/** The list of them, or one of the sections by its id. */
export async function openSettings(page: Page, section?: string) {
  await openSharedSettings(page);
  await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();
  if (section !== undefined) await openSection(page, section);
}

export async function leaveSettings(page: Page) {
  await backToPhotos(page).click();
  await expect(page.getByRole("heading", { name: "Settings" })).toBeHidden();
}

const pluginsTitle = (page: Page) =>
  page.getByRole("heading", { name: "Modules", level: 1 });

const modulesLink = /^Modules/;
const appsKey = /: change app$/;

/** By its tab in the header, or on a phone from the list behind "Fade". */
export async function openPlugins(page: Page) {
  const header = page.getByRole("banner");
  const link = header
    .getByRole("link", { name: modulesLink })
    .filter({ visible: true });
  if ((await link.count()) === 0) {
    await header.getByRole("button", { name: appsKey }).click();
  }
  await link.click();
  await expect(pluginsTitle(page)).toBeVisible();
}

export async function leavePlugins(page: Page) {
  await backToPhotos(page).click();
  await expect(pluginsTitle(page)).toBeHidden();
}

const Troubleshooting = "/modules/troubleshooting";

/** Without the editor: switches the module on, and opens its settings. */
export async function troubleshoot(page: Page) {
  await page.goto(Troubleshooting);
  await page.getByRole("switch", { name: "Troubleshooting" }).click();
  await page.goto("/settings?section=troubleshooting");
}

const anything = /./;
/** Find something by its name, and do or open the first result. */
export const search = async (page: Page, query: string) => {
  await page.keyboard.press("Control+k");
  const field = page
    .getByRole("dialog", { name: "Search" })
    .getByRole("combobox");
  await field.pressSequentially(query);
  await expect(page.getByRole("option").first()).toHaveAttribute(
    "aria-selected",
    anything,
  );
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog", { name: "Search" })).toHaveCount(0);
};

/** A tenth of a second of silence. */
export function wav() {
  const samples = 800;
  const bytes = Buffer.alloc(44 + samples, 128);
  bytes.write("RIFF");
  bytes.writeUInt32LE(36 + samples, 4);
  bytes.write("WAVEfmt ", 8);
  bytes.writeUInt32LE(16, 16);
  bytes.writeUInt16LE(1, 20);
  bytes.writeUInt16LE(1, 22);
  bytes.writeUInt32LE(8000, 24);
  bytes.writeUInt32LE(8000, 28);
  bytes.writeUInt16LE(1, 32);
  bytes.writeUInt16LE(8, 34);
  bytes.write("data", 36);
  bytes.writeUInt32LE(samples, 40);
  return bytes;
}

const NotSync = /^(?!Sync with Boites$)/;

/** What turns a module on, as one that someone added has a switch for its sync. */
export const moduleSwitch = (of: Page | Locator) =>
  of.getByRole("switch", { name: NotSync });
