import type { Page } from "@playwright/test";
import type { Sharp } from "sharp";
import type { FolderFile } from "../testings/folder";
import { Buffer } from "node:buffer";
import { expect, test } from "@playwright/test";
import { number, save, shoot } from "@shikanime-studio/config/pictures";
import { Example } from "@shikanime-studio/modules/writing";
import sharp from "sharp";
import { takeModel } from "../testings/browser-model";
import { listedPhoto } from "../testings/controls";
import { drawnBodies } from "../testings/drawn-body";
import { drawnPeople } from "../testings/drawn-face";
import { drawnPicture } from "../testings/drawn-pictures";
import { FakeDrive } from "../testings/drive";
import { filtered } from "../testings/filtered";
import {
  addStep,
  allPhotos,
  changeStep,
  choose,
  enter,
  enterLibrary,
  fixture,
  groupTab,
  openFolder,
  openPanel,
  openPhoto,
  openPlugins,
  pageTab,
  photo,
  picture,
  press,
  saveIn,
  settled,
  slider,
  takeLayout,
  unopened,
} from "../testings/folder";
import { leaning } from "../testings/leaning";
import { openModule } from "../testings/live";
import { playSignIn } from "../testings/provider";
import { FakeStudio } from "../testings/studio";
import { takenAt } from "../testings/taken-at";
import { drawn, Guide, saveBeside } from "./picture";

/** Every picture of the guide, each taken from Fade itself. */

const [dancer, vampire, singer] = [
  "_DSC0385.JPG",
  "_DSC0455.JPG",
  "_DSC0466.JPG",
].map(fixture) as [FolderFile, FolderFile, FolderFile];
const shootOfThree = [dancer, vampire, singer];

const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
const panel = (page: Page, name: string) =>
  page.getByRole("region", { name, exact: true }).first();

/** The same photo, as it would be if something had gone wrong. */
const spoiled = async (
  { name, bytes }: FolderFile,
  spoil: (image: Sharp) => Sharp,
): Promise<FolderFile> => ({
  name,
  bytes: await spoil(sharp(bytes).autoOrient())
    .jpeg({ quality: 95 })
    .toBuffer(),
});

/** Where a cable hangs into the photo, as fractions of its sides. */
const Cable = [
  [0.004, 0.16],
  [0.08, 0.17],
  [0.16, 0.15],
  [0.23, 0.1],
  [0.28, 0.004],
] as const;
const [CableWidth, CableHeight] = [584, 876];
const cable = Buffer.from(
  `<svg width="${CableWidth}" height="${CableHeight}"><polyline points="${Cable.map(
    ([x, y]) => `${x * CableWidth},${y * CableHeight}`,
  ).join(" ")}" fill="none" stroke="#222" stroke-width="6"
  stroke-linejoin="round" stroke-linecap="square"/></svg>`,
);

/** A place on the photo, as fractions of its sides. */
async function placeOf(
  page: Page,
  name: string,
  [x, y]: readonly [number, number],
) {
  const box = (await photo(page, name).boundingBox())!;
  return [box.x + x * box.width, box.y + y * box.height] as const;
}

/** Without the pointer, which would light up what is under it. */
const rest = (page: Page) => page.mouse.move(0, 0);

test("the window", async ({ page }) => {
  await openFolder(page, shootOfThree);
  await settled(page, dancer.name);
  const marked = [
    page.getByRole("banner").getByRole("link", { name: "Photos" }),
    page.getByRole("group", { name: /^Photo/ }).first(),
    panel(page, "Photos"),
    panel(page, "Steps"),
    panel(page, "Edit"),
    page.getByRole("banner").getByRole("link", { name: "Guide" }),
    button(page, "Search"),
  ];
  await number(page, marked);
  await shoot(Guide, page, "window");
});

test("presets under the photo", async ({ page }) => {
  await openFolder(page, shootOfThree);
  await page.getByRole("tab", { name: "Presets", exact: true }).click();
  await button(page, "Golden hour").click();
  await rest(page);
  // Each is drawn once nothing else is.
  await page.waitForTimeout(12_000);
  await shoot(Guide, page, "presets", [panel(page, "Presets")]);
});

test("a preset that is pointed at, on the sliders", async ({ page }) => {
  await openFolder(page, shootOfThree);
  await page.getByRole("tab", { name: "Presets", exact: true }).click();
  await rest(page);
  // Each is drawn once nothing else is.
  await page.waitForTimeout(12_000);
  await button(page, "Punchy").hover();
  await expect(slider(page, "Highlights")).toHaveAttribute(
    "aria-valuenow",
    "-0.3",
  );
  await page.waitForTimeout(3000);
  await shoot(Guide, page, "preset-sliders");
});

test("one backdrop color in all photos", async ({ page }) => {
  // It looks for people in each of them.
  test.setTimeout(240_000);
  const walls = [
    ["first.png", "#9aa7b0", "#6d7a84"],
    ["second.png", "#8a8377", "#5f594f"],
    ["third.png", "#8f9a86", "#5c6a5a"],
  ] as const;
  const files = [];
  for (const [name, top, bottom] of walls) {
    const { bytes } = await drawnPeople(page, [top, bottom]);
    files.push({ name, bytes });
  }
  await openFolder(page, files);
  await enterLibrary(page, "Match colors");
  await listedPhoto(page, "third.png").click({ modifiers: ["Shift"] });
  await choose(page, "What to match", "Backdrop");
  await button(page, "Match 2 other photos").click();
  await expect(page.getByRole("status", { name: "Match result" })).toHaveText(
    "Matched 2 photos",
    { timeout: 180_000 },
  );
  // The small pictures are drawn again after that.
  await page.waitForTimeout(8000);
  await shoot(Guide, page, "match-backdrop");
});

test("a shoot that is finished in one go", async ({ page }) => {
  test.setTimeout(240_000);
  await page.goto("/");
  const drawn = [
    ["_DSC0385.JPG", "1.jpg", "none", false],
    ["_DSC0385.JPG", "2.jpg", "blur(4px)", false],
    ["_DSC0385.JPG", "3.jpg", "brightness(0.7) sepia(0.3)", true],
    ["_DSC0455.JPG", "4.jpg", "none", false],
  ] as const;
  const files = [];
  for (const [name, as, filter, isMirrored] of drawn) {
    files.push(await filtered(page, fixture(name), as, filter, isMirrored));
  }
  await openFolder(page, files);
  await enterLibrary(page, "Finish a shoot");
  await choose(page, "Preset", "Golden hour");
  await button(page, "Finish 4 photos").click();
  await expect(page.getByRole("status", { name: "Shoot result" })).toHaveText(
    "Finished 3 of 4 photos",
    { timeout: 180_000 },
  );
  // The small pictures are drawn again after that.
  await page.waitForTimeout(8000);
  await rest(page);
  await shoot(Guide, page, "finish");
});

test("new photos that come in by themselves", async ({ page }) => {
  await openFolder(page, [fixture("_DSC0385.JPG")]);
  await enterLibrary(page, "Finish a shoot");
  await choose(page, "Preset", "Golden hour");
  await page.getByRole("switch", { name: "Watch for new photos" }).click();
  const came = page.getByRole("status", { name: "New photos" });
  await expect(came).toContainText("by themselves");
  for (const [index, name] of ["_DSC0455.JPG", "_DSC0466.JPG"].entries()) {
    await saveIn(page, "shoot", fixture(name));
    await expect(came).toContainText(`${index + 1} new`);
  }
  // The small pictures are drawn again with the preset.
  await page.waitForTimeout(8000);
  await rest(page);
  await came.scrollIntoViewIfNeeded();
  await shoot(Guide, page, "watch");
});

test("a preset that retouches people", async ({ page }) => {
  // Each step looks for people first.
  test.setTimeout(240_000);
  const { bytes } = await drawnPeople(page);
  const files = ["first.png", "second.png"].map((name) => ({ name, bytes }));
  await openFolder(page, files, "effects");
  await addStep(page, "Change hair color");
  await addStep(page, "Change the color of clothes");
  await page.getByRole("tab", { name: "Presets", exact: true }).click();
  await button(page, "Save this").click();
  const window = page.getByRole("dialog", { name: "Save as preset" });
  await window.getByRole("textbox", { name: "Name" }).fill("My portraits");
  await expect(window.locator("[aria-busy=true]")).toHaveCount(0, {
    timeout: 120_000,
  });
  await rest(page);
  await shoot(Guide, page, "retouch-preset");
});

test("two photos head to head", async ({ page }) => {
  await openFolder(page, shootOfThree);
  await enter(page, "Library");
  await button(page, "Grid").click();
  await page.getByRole("menuitemradio", { name: "Head to head" }).click();
  await expect(
    page.getByRole("button", { name: /is better$/ }).getByRole("img"),
  ).toHaveCount(2);
  await page.waitForTimeout(3000);
  await rest(page);
  await shoot(Guide, page, "head-to-head");
});

test("all photos", async ({ page }) => {
  await openFolder(page, shootOfThree);
  await enter(page, "Library");
  await expect(allPhotos(page)).toBeVisible();
  await page.waitForTimeout(1500);
  await shoot(Guide, page, "library");

  await takeLayout(page, "Choosing");
  await rest(page);
  await page.waitForTimeout(1500);
  await shoot(Guide, page, "library-panels");
  await takeLayout(page, "Fade's own");
  await rest(page);
  await page.waitForTimeout(1500);

  await allPhotos(page).getByRole("checkbox").first().click();
  await page.getByRole("checkbox", { name: `Choose ${vampire.name}` }).click();
  await rest(page);
  await shoot(Guide, page, "several", [
    allPhotos(page),
    page.getByRole("group", { name: "Chosen photos" }),
  ]);
});

test("the scenes of a shoot", async ({ page }) => {
  const times = [
    ...[dancer, dancer, dancer, dancer].map((photo, i) => ({
      ...{ photo, time: `14:0${i}:10` },
    })),
    ...[vampire, vampire, vampire].map((photo, i) => ({
      ...{ photo, time: `15:2${i}:30` },
    })),
    ...[singer, singer].map((photo, i) => ({ photo, time: `16:1${i}:00` })),
  ];
  await openFolder(
    page,
    times.map(({ photo, time }, i) =>
      takenAt(photo, `DSC0${400 + i}.JPG`, time),
    ),
  );
  await enter(page, "Library");
  await button(page, "Order").click();
  await page.getByRole("menuitemcheckbox", { name: "Group by scene" }).click();
  await page.keyboard.press("Escape");
  await button(page, "More for Scene 1").click();
  await page.getByRole("menuitem", { name: "Rename" }).click();
  const field = page.getByRole("textbox", { name: "Name of the scene" });
  await field.fill("By the river");
  await field.press("Enter");
  await page
    .getByRole("checkbox", { name: "Choose the photos of Scene 2" })
    .click();
  await rest(page);
  await page.waitForTimeout(1500);
  await shoot(Guide, page, "scenes");
});

test("a phone", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 780 });
  await page.addInitScript(() => {
    Reflect.deleteProperty(window, "showDirectoryPicker");
  });
  await expect(async () => {
    await page.goto("/?new=true");
    const [chooser] = await Promise.all([
      page.waitForEvent("filechooser", { timeout: 20_000 }),
      button(page, "Choose photos").click(),
    ]);
    await chooser.setFiles(
      shootOfThree.map(({ name, bytes }) => ({
        name,
        mimeType: "image/jpeg",
        buffer: Buffer.from(bytes),
      })),
    );
    await button(page, "Create project").click();
    await unopened(page).first().click();
    await expect(allPhotos(page)).toBeVisible();
  }).toPass({ timeout: 120_000 });
  const shots = [];
  await openPhoto(page);
  await button(page, "Color").click();
  await settled(page, dancer.name);
  shots.push(await page.screenshot());
  await pageTab(page, "Photos").click();
  await page.waitForTimeout(1500);
  shots.push(await page.screenshot());
  await openPhoto(page);
  await button(page, "Export").click();
  await page.waitForTimeout(800);
  shots.push(await page.screenshot());
  await saveBeside("phone", shots);
});

test("a new project", async ({ page }) => {
  await page.goto("/?new=true");
  const dialog = page.getByRole("dialog", { name: "New project" });
  await dialog.getByRole("textbox", { name: "Name" }).fill("Figures");
  await rest(page);
  await page.waitForTimeout(500);
  await shoot(Guide, page, "new-project", [dialog]);
});

test("too dark, and flat", async ({ page }) => {
  const dark = await spoiled(vampire, (image) => image.linear(0.4, 0));
  await openFolder(page, [dark]);
  await settled(page, dark.name);
  const before = await drawn(page, dark.name);
  await press(page, "Exposure", "ArrowRight", 44);
  await settled(page, dark.name);
  await rest(page);
  await shoot(Guide, page, "light", [
    page.getByRole("group", { name: "Color", exact: true }),
  ]);
  // A step of its own, whose sliders all start at nothing.
  await press(page, "Contrast", "ArrowRight", 12);
  await settled(page, dark.name);
  await saveBeside("too-dark", [before, await drawn(page, dark.name)]);
});

test("a wrong color", async ({ page }) => {
  const yellow = await spoiled(singer, (image) =>
    image.linear([1.06, 1, 0.8], [0, 0, 0]),
  );
  await openFolder(page, [yellow]);
  await settled(page, yellow.name);
  const before = await drawn(page, yellow.name);
  await press(page, "Temperature", "ArrowLeft", 45);
  await press(page, "Tint", "ArrowRight", 25);
  await settled(page, yellow.name);
  await saveBeside("wrong-color", [before, await drawn(page, yellow.name)]);
  await button(page, "Layouts").click();
  const layouts = page.getByRole("dialog", { name: "Layouts" });
  await layouts.getByText("Color", { exact: true }).click();
  await expect(layouts).toHaveCount(0);
  await rest(page);
  await page.waitForTimeout(3000);
  await shoot(Guide, page, "scopes");
});

test("a part of the photo", async ({ page }) => {
  await openFolder(page, [singer]);
  await settled(page, singer.name);
  const before = await drawn(page, singer.name);
  await addStep(page, "Radial gradient");
  // Its color shows while the mouse is on it.
  await page.locator('[data-part="center"]').hover();
  await page.waitForTimeout(2000);
  await shoot(Guide, page, "gradient", [
    panel(page, "Preview"),
    panel(page, "Steps"),
  ]);
  await page.getByRole("switch", { name: "Invert mask" }).click();
  await press(page, "Exposure", "ArrowLeft", 24);
  await settled(page, singer.name);
  await saveBeside("one-part", [before, await drawn(page, singer.name)]);
});

test("steps and versions", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openFolder(page, [dancer]);
  await settled(page, dancer.name);
  await press(page, "Exposure", "ArrowRight", 6);
  // Changes that follow at once would become one version.
  await expect(button(page, "Pin Exposure 0.30")).toBeVisible();
  await addStep(page, "Radial gradient");
  await press(page, "Contrast", "ArrowRight", 10);
  await settled(page, dancer.name);
  await changeStep(page, "Split");
  // Higher, so that both branches have room.
  const { x, y, width } = (await panel(page, "Steps").boundingBox())!;
  await page.mouse.move(x + width / 2, y);
  await page.mouse.down();
  await page.mouse.move(x + width / 2, y - 60, { steps: 6 });
  await page.mouse.up();
  await page.waitForTimeout(1000);
  await rest(page);
  // On the wire at the start, for the pluses between the steps.
  const photoStep = page.getByRole("button", { name: "Photo without edits" });
  const start = (await photoStep.boundingBox())!;
  await page.mouse.move(start.x + start.width + 12, start.y + 20);
  await page.waitForTimeout(500);
  await shoot(Guide, page, "steps", [panel(page, "Steps")]);
  await button(page, "Pin Exposure 0.30").click();
  await rest(page);
  await shoot(Guide, page, "versions", [
    page.getByRole("tab", { name: "Versions" }),
    page.getByRole("list", { name: "Pinned versions" }),
    page.getByRole("list", { name: "Versions", exact: true }),
  ]);
});

test("cropping", async ({ page }) => {
  await openFolder(page, [vampire]);
  await enter(page, "Frame");
  await button(page, "Crop photo").click();
  await expect(page.getByRole("img", { name: "Crop frame" })).toBeVisible();
  await press(page, "Straighten", "ArrowRight", 30);
  await settled(page, vampire.name);
  await rest(page);
  await shoot(Guide, page, "crop");
});

test("an object that goes", async ({ page }) => {
  const name = "_CABLE.JPG";
  // Which nobody wants in the photo.
  const spoilt = await spoiled(singer, (image) =>
    image.composite([{ input: cable }]),
  );
  await openFolder(page, [{ ...spoilt, name }]);
  const plain = await settled(page, name);
  const before = await drawn(page, name);
  await enter(page, "Frame");
  await button(page, "Heal spots").click();
  await page.getByRole("radio", { name: "Remove", exact: true }).click();
  await press(page, "Spot size", "ArrowRight", 2);
  const [start, ...path] = Cable;
  await page.mouse.move(...(await placeOf(page, name, start)));
  await page.mouse.down();
  for (const at of path) {
    await page.mouse.move(...(await placeOf(page, name, at)), { steps: 8 });
  }
  await page.mouse.up();
  await expect.poll(() => picture(page, name)).not.toBe(plain);
  await settled(page, name);
  await saveBeside("removed", [before, await drawn(page, name)]);
});

test("retouching people", async ({ page }) => {
  await openFolder(page, [dancer]);
  await settled(page, dancer.name);
  await button(page, "Add step").click();
  await page.getByRole("menuitem", { name: "Retouch people" }).click();
  await expect(
    page.getByRole("menuitem", { name: "Whiten teeth" }),
  ).toBeVisible();
  // Without `rest`, which would close the second menu.
  await page.waitForTimeout(500);
  await shoot(Guide, page, "retouch-people", [
    page.getByRole("menu").first(),
    page.getByRole("menu").last(),
    panel(page, "Steps"),
  ]);
});

test("a crop that Fade finds", async ({ page }) => {
  // Someone who is nobody, at a side of a wide photo of a wall with panels.
  const people = await drawnBodies(page);
  const alone = await sharp(people.bytes)
    .extract({ ...{ left: 90, top: 0 }, ...{ width: 480, height: 900 } })
    .extend({
      ...{ left: 180, right: 1060, top: 200, bottom: 150 },
      extendWith: "copy",
    })
    .toBuffer();
  const panels = [130, 620, 1110, 1600]
    .map((x) => `<path d="M${x} 0V972" stroke="#8d979d" stroke-width="5"/>`)
    .join("");
  const wall = Buffer.from(`<svg width="1720" height="1250">${panels}</svg>`);
  const bytes = await sharp(alone)
    .composite([{ input: wall }])
    .toBuffer();
  const photo = await leaning({ name: people.name, bytes }, "lean.jpg", 4);
  await openFolder(page, [photo]);
  await settled(page, photo.name);
  const before = await drawn(page, photo.name);
  await enter(page, "Frame");
  await choose(page, "Shape", "4:5");
  await choose(page, "How close", "The whole person");
  await button(page, "Crop automatically").click();
  await expect(page.getByText("Cropped 1 photo")).toBeVisible();
  await enter(page, "Color");
  await settled(page, photo.name);
  await saveBeside("autocrop", [before, await drawn(page, photo.name)]);
});

test("a part to fill", async ({ context, page }) => {
  await takeModel(context);
  await playSignIn(context, "OpenRouter", {
    ...{
      key: `sk-or-v1-${"0".repeat(64)}`,
      code: "guide-".repeat(4),
      answers: [],
    },
    pictures: {
      names: ["Some image model"],
      make: () => Promise.resolve({ status: 503 }),
    },
  });
  await openFolder(page, [dancer], "effects");
  await settled(page, dancer.name);
  await addStep(page, "Fill");
  await page.getByRole("link", { name: "Set up in the settings" }).click();
  const opened = page.waitForEvent("popup");
  await page.getByRole("link", { name: "Sign in with OpenRouter" }).click();
  const other = await opened;
  if (!other.isClosed()) await other.waitForEvent("close");
  await page.goBack();
  const wanted = page.getByRole("textbox", { name: "What should be there" });
  await wanted.fill("a paper lantern");
  const places = [
    [0.16, 0.2],
    [0.17, 0.26],
    [0.16, 0.32],
  ] as const;
  for (const [at, place] of places.entries()) {
    await page.mouse.move(...(await placeOf(page, dancer.name, place)), {
      steps: 5,
    });
    if (at === 0) await page.mouse.down();
  }
  await page.mouse.up();
  await page
    .locator("form")
    .getByRole("button", { name: "Fill", exact: true })
    .scrollIntoViewIfNeeded();
  await rest(page);
  await settled(page, dancer.name);
  await shoot(Guide, page, "fill");
});

test("the export", async ({ page }) => {
  await openFolder(page, shootOfThree);
  await settled(page, dancer.name);
  await enter(page, "Export");
  await rest(page);
  await page.waitForTimeout(800);
  await shoot(Guide, page, "export", [
    panel(page, "Preview"),
    panel(page, "Export"),
  ]);
});

test("the watermark", async ({ page }) => {
  await page.setViewportSize({ width: 1200, height: 820 });
  await openFolder(page, [dancer]);
  await settled(page, dancer.name);
  await enter(page, "Export");
  await openPanel(page, "Watermark");
  await page
    .getByRole("radiogroup", { name: "Watermark", exact: true })
    .getByRole("radio", { name: "Text", exact: true })
    .click();
  await page.getByRole("textbox", { name: "Text" }).fill("© Studio Hikari");
  await expect(
    page.getByRole("img", { name: "The watermark on the photo" }),
  ).toBeVisible();
  await rest(page);
  await shoot(Guide, page, "watermark", [
    panel(page, "Preview"),
    panel(page, "Watermark"),
  ]);
});

test("the search", async ({ page }) => {
  await openFolder(page, [dancer]);
  await settled(page, dancer.name);
  await page.keyboard.press("Control+k");
  await page.getByRole("combobox").last().pressSequentially("exposure 0.5");
  await expect(page.getByRole("option").first()).toBeVisible();
  // Around the slider that is found, beside the search.
  await expect(page.locator(".spotlight")).toBeVisible();
  await page.waitForTimeout(400);
  await save(Guide, "search", await page.screenshot());
});

test("a photo that is open", async ({ page }) => {
  await openFolder(page, shootOfThree);
  await settled(page, dancer.name);
  await expect(groupTab(page, "Color")).toBeVisible();
  await rest(page);
  await page.waitForTimeout(800);
  await save(Guide, "editing", await page.screenshot());
});

test("a group of one's own", async ({ page }) => {
  await openFolder(page, shootOfThree);
  await settled(page, dancer.name);
  await button(page, "New group of tools").click();
  const dialog = page.getByRole("dialog", { name: "New group of tools" });
  await dialog.getByRole("textbox").fill("Portraits");
  for (const tool of ["Light", "Skin", "Makeup"])
    await dialog.getByRole("checkbox", { name: tool, exact: true }).click();
  await rest(page);
  await page.waitForTimeout(400);
  await shoot(Guide, page, "group", [dialog]);
});

test("an effect from a picture", async ({ page }) => {
  await openFolder(page, [dancer]);
  await enter(page, "Effects");
  await settled(page, dancer.name);
  await button(page, "Add effect").click();
  const [chooser] = await Promise.all([
    page.waitForEvent("filechooser"),
    page.getByRole("menuitem", { name: "From a picture" }).click(),
  ]);
  const { bytes } = await drawnPicture(page, "leak", "Light leak");
  await chooser.setFiles({
    ...{ name: "Light leak.png", mimeType: "image/png" },
    buffer: Buffer.from(bytes),
  });
  await expect(page.getByRole("radio", { name: "Light" })).toBeChecked();
  await settled(page, dancer.name);
  await rest(page);
  await shoot(Guide, page, "picture-effect");
});

test("the modules for cosplay", async ({ page }) => {
  await openFolder(page, [dancer]);
  await settled(page, dancer.name);
  await openPlugins(page);
  await page.getByRole("button", { name: "Cosplay", exact: true }).click();
  const cards = page.getByRole("list", { name: "Modules" });
  await expect
    .poll(() => cards.locator("canvas").count(), { timeout: 60000 })
    .toBeGreaterThan(5);
  await rest(page);
  await page.waitForTimeout(6000);
  await shoot(Guide, page, "cosplay");
});

test("a panel that wants to change a photo", async ({ page }) => {
  await page.setViewportSize({ width: 960, height: 600 });
  await openModule(page, Example);
  const name = "Warm and cool";
  await expect(page.getByRole("heading", { name })).toBeVisible();
  await openFolder(page, [dancer]);
  await page.getByRole("button", { name: "Warmer" }).click();
  await expect(page.getByRole("button", { name: "Always" })).toBeEnabled();
  await page.mouse.move(0, 0);
  await shoot(Guide, page, "module-question");
});

test("the modules", async ({ page }) => {
  await openFolder(page, [dancer]);
  await settled(page, dancer.name);
  await openPlugins(page);
  const cards = page.getByRole("list", { name: "Modules" });
  const top = (await cards.boundingBox())!.y;
  const { height } = (await page.getByRole("banner").boundingBox())!;
  await page.evaluate((y) => window.scrollTo(0, y), top - height - 16);
  await expect
    .poll(() => cards.locator("canvas").count(), { timeout: 60000 })
    .toBeGreaterThan(23);
  await rest(page);
  await page.waitForTimeout(2000);
  await shoot(Guide, page, "modules");
});

test("Share, with two others in the project", async ({ context, page }) => {
  const studio = new FakeStudio();
  const person = (name: string) => {
    const id = name.toLowerCase();
    return { id, name, email: `${id}@example.com` };
  };
  await new FakeDrive().serve(context);
  await studio.signIn(context, person("Aiko"));
  await openFolder(page, shootOfThree);
  await enter(page, "Library");
  await button(page, "Share").click();
  await page.getByRole("switch", { name: "Sync with Boites" }).click();
  await expect(page.getByText("Everything is synced")).toBeVisible();
  studio.join(person("Ren"), "editor");
  studio.join(person("Mina"), "viewer");
  await page.reload();
  await expect(page.getByText("Mina", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("Everything is synced")).toBeVisible();
  await page.getByLabel("Email address").fill("sora@example.com");
  await page.mouse.move(0, 0);
  await shoot(Guide, page, "share");
});
