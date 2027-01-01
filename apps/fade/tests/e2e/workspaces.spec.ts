import type { Locator, Page } from "@playwright/test";
import { Buffer } from "node:buffer";
import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import { Record } from "effect";
import * as fc from "fast-check";
import { button } from "../testings/controls";
import {
  addStep,
  allPhotos,
  changeStep,
  colorsAt,
  EmptyBranch,
  enter,
  fixture,
  goToPlace,
  groupTab,
  openFolder,
  openPanel,
  openPhoto,
  photo,
  press,
  search,
  settled,
  slider,
  toolButton,
  versions,
} from "../testings/folder";

/** Going from one workspace to another, and editing in branches. */

const { name, bytes } = fixture("_DSC0385.JPG");
const middle = [
  [0.5, 0.36],
  [0.45, 0.5],
] as const;

/** Drag something to a point, without letting go. */
async function drag(
  page: Page,
  what: Locator,
  to: { x: number; y: number },
  isReady?: () => Promise<void>,
) {
  const { x, y, width, height } = (await what.boundingBox())!;
  await page.mouse.move(x + width / 2, y + height / 2);
  await page.mouse.down();
  await isReady?.();
  await page.mouse.move(to.x, to.y, { steps: 5 });
}
const panel = (page: Page, name: string) =>
  page.getByRole("region", { name, exact: true }).first();
const tab = (page: Page, name: string) =>
  page.getByRole("tab", { name, exact: true });
const edge = (page: Page, name: string) =>
  page.getByRole("separator", { name, exact: true });

/** Where a panel is, or is folded to. */
const boxOf = async (page: Page, name: string) => {
  const box = await panel(page, name).boundingBox();
  return box ?? { x: -1, y: -1, width: 0, height: 0 };
};
/** Drag a panel by its tab to a point, and let go. */
async function dragPanel(
  page: Page,
  name: string,
  to: { x: number; y: number },
) {
  await drag(page, tab(page, name), to);
  await page.mouse.up();
}

/** The steps from left to right, as they are called. */
const steps = (page: Page) =>
  page
    .getByRole("list", { name: "Graph" })
    .getByRole("listitem")
    .evaluateAll((items) =>
      items
        .map((item) => ({
          x: item.getBoundingClientRect().x,
          y: item.getBoundingClientRect().y,
          label:
            item.querySelector("[aria-pressed]")?.getAttribute("aria-label") ??
            "",
        }))
        .sort((a, b) => a.x - b.x || a.y - b.y)
        .map(({ label }) => label),
    );

test.beforeEach(async ({ page }) => {
  await openFolder(page, [{ name, bytes }]);
});

test("every tool is beside one photo, a tab away", async ({ page }) => {
  const stage = page.getByRole("group", { name: /^Photo/ });
  await stage.evaluate((element) => element.setAttribute("data-kept", "yes"));

  // All groups are in sight at once, and so are names of effects.
  for (const group of ["Crop", "Color", "People", "Repair", "Effects"])
    await expect(groupTab(page, group)).toBeInViewport();
  await groupTab(page, "Effects").click();
  await expect(toolButton(page, "Vignette and grain")).toBeInViewport();
  await groupTab(page, "Color").click();

  await addStep(page, "Radial gradient");
  await page.keyboard.press("z");
  await expect(button(page, "Fit")).toBeVisible();

  await expect(slider(page, "Exposure")).toBeVisible();
  await groupTab(page, "Effects").click();
  await expect(groupTab(page, "Effects")).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await expect(slider(page, "Exposure")).toHaveCount(0);
  await expect(slider(page, "Dehaze")).toHaveCount(0);
  await toolButton(page, "Detail").click();
  await expect(slider(page, "Dehaze")).toBeVisible();
  // Where the step goes is asked once, whatever group is open.
  await expect(slider(page, "Center X")).toHaveCount(1);
  await expect(button(page, "Fit")).toBeVisible();
  // It was never taken away and put back.
  await expect(stage).toHaveAttribute("data-kept", "yes");

  // It is remembered.
  await openFolder(page, [{ name, bytes }]);
  await expect(slider(page, "Dehaze")).toBeVisible();
  await expect(slider(page, "Exposure")).toHaveCount(0);
});

test("all photos are there to choose from, and one opens in place", async ({
  page,
}) => {
  const other = fixture("_DSC0455.JPG");
  await openFolder(page, [{ name, bytes }, other]);
  await enter(page, "Library");
  const photos = allPhotos(page);
  await expect(photos.getByRole("button")).toHaveCount(2);
  await openPanel(page, "Info");
  await expect(page.getByText("584 × 876")).toBeVisible();

  // The panels stay, whichever it is.
  await button(page, `Select ${other.name}`).click();
  await expect(photo(page, other.name)).toBeVisible();
  await expect(slider(page, "Exposure")).toBeVisible();
  await page.goBack();
  await expect(photos).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await expect(button(page, `Select ${name}`)).toHaveAttribute(
    "aria-current",
    "true",
  );
});

test("no panel moves, whatever the middle shows", async ({ page }) => {
  const more = ["b.JPG", "c.JPG"].map((name) => ({ name, bytes }));
  const notes = { name: "notes.txt", bytes: Buffer.from("Some notes") };
  await openFolder(page, [{ name, bytes }, ...more, notes]);
  const places = () =>
    page
      .locator("[data-panel], [data-folded-panel]")
      .evaluateAll((all) =>
        all.map((one) => [
          one.getAttribute("data-panel") ??
            one.getAttribute("data-folded-panel"),
          ...Object.values(one.getBoundingClientRect().toJSON()),
        ]),
      );
  const goes = {
    next: () => page.keyboard.press("ArrowRight"),
    previous: () => page.keyboard.press("ArrowLeft"),
    last: () => page.keyboard.press("End"),
    all: () => enter(page, "Library"),
    one: () => openPhoto(page),
  };
  const before = await places();
  const way = await generated(
    "a way through the photos",
    fc.array(fc.constantFrom(...Record.keys(goes)), {
      minLength: 8,
      maxLength: 12,
    }),
  );
  for (const go of ["last", "all", "one", ...way] as const) {
    await goes[go]();
    await expect.poll(places, go).toEqual(before);
  }
});

test("addresses of the groups lead to the same tools", async ({ page }) => {
  const at = (workspace: string) =>
    openFolder(page, [{ name, bytes }], workspace);
  await at("effects");
  await expect(toolButton(page, "Detail")).toBeVisible();
  await at("people");
  await expect(toolButton(page, "Makeup")).toBeVisible();
  await at("frame");
  await expect(page.getByRole("combobox", { name: "Framing" })).toBeVisible();
  // The folder opens by itself.
  await goToPlace(page, "export");
  await expect(panel(page, "Export")).toBeVisible();
});

test("Export is a tile beside the tools, for one photo and for all", async ({
  page,
}) => {
  const other = fixture("_DSC0455.JPG");
  await openFolder(page, [{ name, bytes }, other]);
  await expect(button(page, "This device")).toHaveCount(0);
  await button(page, "Show Export").click();
  await expect(button(page, "This device")).toBeEnabled();
  await expect(slider(page, "Exposure")).toBeVisible();

  // The photo that leaves is chosen there.
  await button(page, `Select ${other.name}`).click();
  await expect(photo(page, other.name)).toBeVisible();
  await enter(page, "Library");
  await expect(button(page, "This device")).toBeEnabled();

  // It is remembered, and folds again.
  await openFolder(page, [{ name, bytes }, other]);
  await expect(button(page, "This device")).toBeVisible();
  await button(page, "Hide Export").click();
  await expect(button(page, "This device")).toHaveCount(0);
  await expect(button(page, "Show Export")).toBeVisible();
});

test("a held key steps through the layouts, and lets go of one", async ({
  page,
}) => {
  const list = page.getByRole("list", { name: "Layouts" });
  const wanted = list.locator("[aria-current=true]");
  const step = () => page.keyboard.press("l");
  /** As often as said, and then lets go. */
  const go = async (times: number) => {
    await page.keyboard.down("Alt");
    for (let at = 0; at < times; at++) await step();
    const taken = (await wanted.textContent()) ?? "";
    await page.keyboard.up("Alt");
    await expect(list).toHaveCount(0);
    return taken;
  };
  const isTaken = async (of: string) => {
    await button(page, "Layouts").click();
    const window = page.getByRole("dialog", { name: "Layouts" });
    await expect(window.getByRole("checkbox", { name: of })).toBeChecked();
    await page.keyboard.press("Escape");
    await expect(window).toHaveCount(0);
  };

  const times = await generated("presses", fc.integer({ min: 1, max: 4 }));
  const taken = await go(times);
  expect(taken).not.toBe("Fade's own");
  await isTaken(taken);

  // One press goes back to the one before, and another one comes here again.
  expect(await go(1)).toBe("Fade's own");
  await isTaken("Fade's own");
  expect(await go(1)).toBe(taken);

  // Escape leaves the panels as they are.
  await page.keyboard.down("Alt");
  await step();
  await expect(wanted).toHaveText("Fade's own");
  await page.keyboard.press("Escape");
  await expect(list).toHaveCount(0);
  await page.keyboard.up("Alt");
  await isTaken(taken);
});

test("panels that were moved are not lost by stepping to a layout", async ({
  page,
}) => {
  await dragPanel(page, "Levels", { x: 5, y: 300 });
  const moved = async () => (await boxOf(page, "Levels")).x;
  await expect.poll(moved).toBe(0);
  await page.keyboard.press("Alt+l");
  await expect.poll(moved).not.toBe(0);
  await page.keyboard.press("Alt+l");
  await expect.poll(moved).toBe(0);
});

test("leaving Crop puts the frame away", async ({ page }) => {
  await groupTab(page, "Color").click();
  await groupTab(page, "Crop").click();
  const frame = page.getByRole("img", { name: "Crop frame" });
  await expect(frame).toBeVisible();
  await groupTab(page, "Color").click();
  await expect(frame).toHaveCount(0);
  await groupTab(page, "Crop").click();
  await expect(frame).toBeVisible();
  await enter(page, "Library");
  await enter(page, "Color");
  await expect(photo(page, name)).toBeVisible();
  await expect(frame).toHaveCount(0);
});

test("an edge makes panels larger, folds them, and brings them back", async ({
  page,
}) => {
  const left = edge(page, "Width of Versions");
  const widthOf = async () => (await boxOf(page, "Versions")).width;
  const photoHeight = async () =>
    (await photo(page, name).boundingBox())!.height;
  const before = await widthOf();
  await drag(page, left, { x: 340, y: 400 });
  await page.mouse.up();
  await expect.poll(widthOf).toBeGreaterThan(before + 50);
  const wide = await widthOf();

  await drag(page, left, { x: 5, y: 400 });
  await page.mouse.up();
  await expect(versions(page)).toHaveCount(0);

  // The keyboard does the same.
  const under = edge(page, "Height of Steps");
  const height = await photoHeight();
  await under.focus();
  await page.keyboard.press("Enter");
  await expect(panel(page, "Steps")).toHaveCount(0);
  await expect.poll(photoHeight).toBeGreaterThan(height + 30);

  // It is remembered.
  await openFolder(page, [{ name, bytes }]);
  await expect(panel(page, "Steps")).toHaveCount(0);
  await expect(versions(page)).toHaveCount(0);
  await under.focus();
  await page.keyboard.press("Enter");
  await expect(panel(page, "Steps")).toBeVisible();

  // What is left of the panel stays beside all photos, and brings it back.
  const clock = page
    .getByRole("banner")
    .getByRole("button", { name: "Versions" });
  await enter(page, "Library");
  await expect(clock).toHaveCount(0);
  await expect(button(page, "Show Versions")).toBeVisible();
  await enter(page, "Color");
  await expect(clock).toHaveCount(0);
  await button(page, "Show Versions").click();
  await expect.poll(widthOf).toBeCloseTo(wide, 0);
  await button(page, "Hide Versions").click();
  await button(page, "Show Versions").click();
  await expect(versions(page)).toHaveCount(1);
  await expect.poll(widthOf).toBeCloseTo(wide, 0);
});

test("a panel is dragged by its tab to anywhere around the photo", async ({
  page,
}) => {
  const { width, height } = page.viewportSize()!;
  const stage = page.getByRole("group", { name: /^Photo/ });
  await stage.evaluate((element) => element.setAttribute("data-kept", "yes"));
  const photoBox = async () => (await photo(page, name).boundingBox())!;

  // Escape leaves it where it was, and so does the middle of the photo.
  const title = tab(page, "Versions");
  await drag(page, title, { x: width - 5, y: 100 });
  await page.keyboard.press("Escape");
  await page.mouse.up();
  const { x, y, ...size } = await photoBox();
  await dragPanel(page, "Versions", {
    ...{ x: x + size.width / 2, y: y + size.height / 2 },
  });
  expect((await boxOf(page, "Versions")).x).toBe(0);

  // Along a side, above the photo, and under another panel.
  await dragPanel(page, "Versions", { x: width - 5, y: 300 });
  await expect
    .poll(async () => (await boxOf(page, "Versions")).x)
    .toBeGreaterThan((await boxOf(page, "Edit")).x);
  await dragPanel(page, "Photos", { x: x + size.width / 2, y: y + 10 });
  await expect
    .poll(async () => (await boxOf(page, "Photos")).y)
    .toBeLessThan((await photoBox()).y);
  const steps = await boxOf(page, "Steps");
  await dragPanel(page, "Vectorscope", {
    x: steps.x + steps.width - 30,
    y: steps.y + steps.height / 2,
  });
  await expect
    .poll(async () => (await boxOf(page, "Vectorscope")).y)
    .toBeGreaterThan(height / 2);
  await expect(button(page, `Select ${name}`)).toBeVisible();
  // The photo was never taken away and put back.
  await expect(stage).toHaveAttribute("data-kept", "yes");

  const where = () =>
    Promise.all(
      ["Versions", "Photos", "Vectorscope"].map((of) => boxOf(page, of)),
    );
  const before = await where();
  await openFolder(page, [{ name, bytes }]);
  await expect.poll(where).toEqual(before);
});

test("the photos are a panel that is dragged like the others", async ({
  page,
}) => {
  const { width, height } = page.viewportSize()!;
  const stage = page.getByRole("group", { name: /^Photo/ });
  await stage.evaluate((element) => element.setAttribute("data-kept", "yes"));
  const xOf = async (of: string) => (await boxOf(page, of)).x;

  // To the left of the steps, and along the whole right side.
  const versionsBox = await boxOf(page, "Versions");
  await dragPanel(page, "Photos", {
    x: versionsBox.x + 10,
    y: versionsBox.y + versionsBox.height / 2,
  });
  await expect.poll(() => xOf("Photos")).toBe(0);
  expect(await xOf("Versions")).toBeGreaterThan(0);
  await dragPanel(page, "Photos", { x: width - 3, y: height / 2 });
  await expect.poll(() => xOf("Photos")).toBeGreaterThan(await xOf("Edit"));
  // It still shows the photo, which was never taken away and put back.
  await expect(photo(page, name)).toBeVisible();
  await expect(stage).toHaveAttribute("data-kept", "yes");
  // It can't be put away: there would be nothing to see of an edit.
  await expect(button(page, "Hide Photos")).toHaveCount(0);

  // Others share its space, and it is a tab like them.
  const bar = (await tab(page, "Photos").boundingBox())!;
  await dragPanel(page, "Versions", { x: bar.x + 5, y: bar.y + 10 });
  await expect(tab(page, "Versions")).toHaveAttribute("aria-selected", "true");
  await expect(panel(page, "Photos")).toHaveCount(0);
  await tab(page, "Photos").click();
  await expect(photo(page, name)).toBeVisible();

  const before = await boxOf(page, "Photos");
  await openFolder(page, [{ name, bytes }]);
  await expect.poll(() => boxOf(page, "Photos")).toEqual(before);

  // The search does the same without a mouse.
  await search(page, "Move Photos to the left");
  await expect.poll(() => xOf("Photos")).toBe(0);
});

test("panels share a space as tabs, and fold to a title or icons", async ({
  page,
}) => {
  const scope = await boxOf(page, "Levels");
  await dragPanel(page, "Versions", { x: scope.x + 200, y: scope.y + 10 });
  await expect(tab(page, "Versions")).toHaveAttribute("aria-selected", "true");
  await expect(panel(page, "Levels")).toHaveCount(0);
  await tab(page, "Vectorscope").click();
  await expect(panel(page, "Vectorscope")).toBeVisible();
  await expect(versions(page)).toHaveCount(0);
  // The keyboard goes on from the tab that it chose.
  await expect(tab(page, "Vectorscope")).toBeFocused();

  // Over others they fold to a row, and the whole side to a column of icons.
  await tab(page, "Vectorscope").dblclick();
  const icon = button(page, "Show Vectorscope");
  await expect(panel(page, "Vectorscope")).toHaveCount(0);
  const other = button(page, "Show Levels");
  const isBeside = async (along: "x" | "y") =>
    (await icon.boundingBox())![along] !== (await other.boundingBox())![along];
  expect([await isBeside("x"), await isBeside("y")]).toEqual([true, false]);
  await button(page, "Hide Edit").click();
  await expect.poll(() => isBeside("y")).toBe(true);
  expect(await isBeside("x")).toBe(false);
  await button(page, "Show Versions").click();
  await expect(versions(page)).toHaveCount(1);

  // A tab is dragged out, and the search does the same without a mouse.
  await dragPanel(page, "Vectorscope", { x: 5, y: 300 });
  await expect.poll(async () => (await boxOf(page, "Vectorscope")).x).toBe(0);
  await expect(page.getByRole("button", { name: /^More for/ })).toHaveCount(0);
  await search(page, "Move Vectorscope to the right");
  await expect
    .poll(async () => (await boxOf(page, "Vectorscope")).x)
    .toBeGreaterThan(scope.x - 1);
});

test("tabs are put in another order, and move together by their bar", async ({
  page,
}) => {
  const names = (of: string) =>
    panel(page, of)
      .getByRole("tablist")
      .first()
      .getByRole("tab")
      .evaluateAll((tabs) => tabs.map((one) => one.getAttribute("aria-label")));
  const started = ["Levels", "Waveform", "Parade", "Vectorscope"];
  expect(await names("Levels")).toEqual(started);

  // Before the tab that it is let go on, and after it.
  const levels = (await tab(page, "Levels").boundingBox())!;
  await dragPanel(page, "Parade", { x: levels.x + 20, y: levels.y + 10 });
  await expect
    .poll(() => names("Parade"))
    .toEqual(["Parade", "Levels", "Waveform", "Vectorscope"]);
  const last = (await tab(page, "Waveform").boundingBox())!;
  await dragPanel(page, "Parade", {
    x: last.x + last.width - 5,
    y: last.y + 10,
  });
  await expect.poll(() => names("Parade")).toEqual(started);

  await drag(page, panel(page, "Parade").locator("[data-panel-grip]"), {
    ...{ x: 5, y: 300 },
  });
  await page.mouse.up();
  await expect.poll(async () => (await boxOf(page, "Parade")).x).toBe(0);
  expect(await names("Parade")).toEqual(started);

  await openFolder(page, [{ name, bytes }]);
  await expect.poll(async () => (await boxOf(page, "Parade")).x).toBe(0);
  expect(await names("Parade")).toEqual(started);
});

test("panels that this Fade does not have keep their spot", async ({
  page,
}) => {
  await page.evaluate(() => {
    const space = (panel: string, isFolded = false) => ({
      ...{ _tag: "space", panels: [panel], isFolded },
    });
    const column = (...parts: readonly object[]) => ({
      ...{ _tag: "line", axis: "column", parts },
    });
    const parts = [
      column(space("future"), space("scopes"), space("versions", true)),
      column(space("preview"), space("photos"), space("steps")),
      space("tools"),
    ];
    const grids = { edit: { _tag: "line", axis: "row", parts } };
    localStorage.setItem("fade-settings", JSON.stringify({ grids }));
  });
  await openFolder(page, [{ name, bytes }]);
  // What was one panel then are tabs in its place.
  await expect.poll(async () => (await boxOf(page, "Levels")).x).toBe(0);
  for (const of of ["Waveform", "Parade", "Vectorscope"])
    await expect(
      panel(page, "Levels").getByRole("tab", { name: of }),
    ).toBeVisible();
  await expect(button(page, "Show Versions")).toBeVisible();
  // The row of photos was a panel, and is under the open one now.
  await expect(panel(page, "Photos")).toHaveCount(1);

  // One that this Fade does not have keeps its spot through a change.
  await button(page, "Hide Steps").click();
  await expect(panel(page, "Steps")).toHaveCount(0);
  const stored = await page.evaluate(() =>
    localStorage.getItem("fade-settings"),
  );
  expect(stored).toMatch(/"future".*"histogram".*"versions".*"photos"/);
});

/** The window to choose a layout, once it is open. */
const layoutsOf = (page: Page) => {
  const list = page.getByRole("dialog", { name: "Layouts" });
  const layout = (of: string) =>
    list.getByRole("checkbox", { name: of, exact: true });
  return {
    ...{ list, layout },
    open: () => button(page, "Layouts").click(),
    choose: async (of: string) => {
      await list.getByText(of, { exact: true }).click();
      await expect(list).toHaveCount(0);
    },
  };
};

test("layouts are saved under a name, and gone back to", async ({ page }) => {
  const { list, layout, open, choose } = layoutsOf(page);
  const act = (of: string) => list.getByRole("button", { name: of });
  const field = list.getByRole("textbox", { name: "Name this layout" });
  const [first, second] = await generated(
    "names of a layout",
    fc.uniqueArray(fc.stringMatching(/^[A-Z][a-z]{4,12}$/), {
      ...{ minLength: 2, maxLength: 2 },
    }),
  );
  const start = await boxOf(page, "Levels");
  await dragPanel(page, "Levels", { x: 5, y: 300 });
  await expect.poll(async () => (await boxOf(page, "Levels")).x).toBe(0);

  await open();
  await expect(layout("Fade's own")).not.toBeChecked();
  await expect(act("Save layout")).toBeDisabled();
  await field.fill(first!);
  await page.keyboard.press("Enter");
  await expect(layout(first!)).toBeChecked();
  await choose("Fade's own");
  await expect.poll(() => boxOf(page, "Levels")).toEqual(start);

  // It gets another name, but not that of another one.
  await open();
  await expect(layout("Fade's own")).toBeChecked();
  await field.fill("Other");
  await page.keyboard.press("Enter");
  await act(`Rename the layout ${first}`).click();
  const renamed = list.getByRole("textbox", { name: "Name of the layout" });
  await renamed.fill("Other");
  await expect(act("Save the name")).toBeDisabled();
  await renamed.fill(second!);
  await page.keyboard.press("Enter");
  await expect(layout(second!)).not.toBeChecked();
  await expect(layout(first!)).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(list).toHaveCount(0);

  // It is there on the next visit, and the search knows it by its name.
  await openFolder(page, [{ name, bytes }]);
  await search(page, `use the layout ${second}`);
  await expect.poll(async () => (await boxOf(page, "Levels")).x).toBe(0);

  // All photos have the same.
  await enter(page, "Library");
  await open();
  await expect(layout(second!)).toBeChecked();
  await page.keyboard.press("Escape");

  await search(page, "layouts");
  await act(`Delete the layout ${second}`).click();
  await expect(layout(second!)).toHaveCount(0);
  await page.keyboard.press("Escape");
  // The panels stay where they are.
  expect((await boxOf(page, "Levels")).x).toBe(0);
});

/** What is in front in each layout that comes with Fade, but the preview. */
const InFront = {
  Simple: ["Edit"],
  Choosing: ["Filter", "Info"],
  Color: ["Edit", "Waveform", "Vectorscope", "Steps"],
  Export: ["Export"],
} as const satisfies Record<string, readonly string[]>;

test("a layout that comes with Fade is chosen by its picture", async ({
  page,
}) => {
  const { list, layout, open, choose } = layoutsOf(page);
  const layouts = Object.entries(InFront);
  for (const middle of ["Library", "Color"] as const) {
    const order = await generated(
      `the order they are chosen in, in ${middle}`,
      fc.shuffledSubarray(layouts, { minLength: layouts.length }),
    );
    await enter(page, middle);
    for (const [one, inFront] of order) {
      await open();
      await choose(one);
      for (const of of inFront) await expect(panel(page, of)).toBeVisible();
      await expect(page.locator("[data-panel]")).toHaveCount(
        inFront.length + 1,
      );
      await open();
      await expect(list.getByRole("checkbox", { checked: true })).toHaveCount(
        1,
      );
      await expect(layout(one)).toBeChecked();
      await page.keyboard.press("Escape");
    }
    await open();
    await choose("Fade's own");
  }

  // A phone on its side has room for two of them, and scrolls to the rest.
  await page.setViewportSize({ width: 844, height: 390 });
  await open();
  await expect(layout("Simple")).toBeVisible();
  await expect(layout("Color")).toHaveCount(0);
  await list.getByRole("textbox").scrollIntoViewIfNeeded();
  const box = (await list.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(844);
  expect(box.y + box.height).toBeLessThanOrEqual(390);
});

/** Move a finger to the right, as far as it says. */
async function swipe(page: Page, from: { x: number; y: number }, by: number) {
  const cdp = await page.context().newCDPSession(page);
  const touch = (type: "touchStart" | "touchMove" | "touchEnd", at?: number) =>
    cdp.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: at === undefined ? [] : [{ x: from.x + at, y: from.y }],
    });
  await touch("touchStart", 0);
  for (let at = 10; at <= by; at += 10) await touch("touchMove", at);
  await touch("touchEnd");
  await cdp.detach();
}

const AllTabs = [
  ...["versions", "ask", "steps", "presets", "histogram", "waveform"],
  ...["parade", "vectorscope", "color", "effects", "frame", "people"],
];
/** One space with these tabs beside the photo, or folded under the tools. */
const tabsIn = (panels: readonly string[], isFolded: boolean) => {
  const tabs = { _tag: "space", panels, isFolded, size: 180 };
  const tools = { _tag: "space", panels: ["tools"], isFolded: false };
  return {
    ...{ _tag: "line", axis: "row" },
    parts: [
      { _tag: "space", panels: ["preview"], isFolded: false },
      isFolded
        ? { _tag: "line", axis: "column", parts: [tools, tabs], size: 180 }
        : tabs,
    ],
  };
};

for (const look of ["open", "folded"] as const) {
  test(`tabs that have no room scroll, by wheel and finger, ${look}`, async ({
    page,
  }) => {
    const ids = await generated(
      "the order of the tabs",
      fc.shuffledSubarray(AllTabs, { minLength: AllTabs.length }),
    );
    await page.setViewportSize({ width: 800, height: 720 });
    await page.evaluate(
      (grid) => {
        const grids = { edit: grid };
        localStorage.setItem("fade-settings", JSON.stringify({ grids }));
      },
      tabsIn(ids, look === "folded"),
    );
    await page.reload();
    const tabs =
      look === "folded"
        ? // Those of this tile, as more are folded at the right.
          page
            .locator(".studio-tiles__bar", {
              has: page.locator("[data-folded-panel=vectorscope]"),
            })
            .locator("[data-folded-panel]")
        : page
            .locator('[role="tablist"]', { has: tab(page, "Vectorscope") })
            .getByRole("tab");
    await expect(tabs).toHaveCount(ids.length);
    const [first, last] = [tabs.first(), tabs.last()];
    await expect(first).toBeInViewport({ ratio: 0.9 });
    await expect(last).not.toBeInViewport({ ratio: 0.5 });
    await first.hover();
    await page.mouse.wheel(0, 2000);
    await expect(last).toBeInViewport({ ratio: 0.9 });

    // A finger goes the other way, and takes no tab along.
    const from = (await last.boundingBox())!;
    await expect(async () => {
      await swipe(page, { x: from.x - 40, y: from.y + 12 }, 100);
      await expect(first).toBeInViewport({ ratio: 0.9, timeout: 500 });
    }).toPass();
    await expect(tabs).toHaveCount(ids.length);

    // The last one can be opened, and stays in sight.
    await first.hover();
    await page.mouse.wheel(0, 2000);
    const label = (await last.getAttribute("aria-label"))!;
    const opened = tab(page, label.replace("Show ", ""));
    await last.click();
    await expect(opened).toHaveAttribute("aria-selected", "true");
    await expect(opened).toBeInViewport({ ratio: 0.9 });
  });
}

test("panels give way in a small window, and are as before after it", async ({
  page,
}) => {
  await page.evaluate(() => {
    const space = (panels: readonly string[], size?: number) => ({
      ...{ _tag: "space", panels, isFolded: false, size },
    });
    const scopes = [space(["vectorscope"]), space(["waveform"])];
    const around = [
      { _tag: "line", axis: "column", parts: scopes, size: 260 },
      { _tag: "space", panels: ["preview"], isFolded: false },
      space(["steps", "versions"], 280),
    ];
    const parts = [
      { _tag: "line", axis: "row", parts: around },
      space(["color", "effects", "tools", "export"], 320),
    ];
    const grids = { edit: { _tag: "line", axis: "column", parts } };
    localStorage.setItem("fade-settings", JSON.stringify({ grids }));
  });
  await openFolder(page, [{ name, bytes }]);
  await expect(panel(page, "Color")).toBeVisible();

  const usual = { width: 1280, height: 720 };
  const sizes = () =>
    page.locator("[data-panel]").evaluateAll((panels) =>
      panels.map((one) => {
        const { width, height } = one.getBoundingClientRect();
        return [Math.round(width), Math.round(height)];
      }),
    );
  const before = await sizes();
  const windows = await generated(
    "smaller windows",
    fc.array(
      fc.record({
        width: fc.integer({ min: 780, max: 1000 }),
        height: fc.integer({ min: 360, max: 480 }),
      }),
      { minLength: 3, maxLength: 5 },
    ),
  );
  for (const small of windows) {
    await page.setViewportSize(small);
    // The panel under the photo leaves a third of the window for it.
    await expect
      .poll(async () => (await boxOf(page, "Color")).width)
      .toBe(small.width);
    const low = (await boxOf(page, "Color")).height;
    expect(low).toBeLessThan((small.height * 2) / 3);
    await expect(panel(page, "Waveform")).toBeVisible();
    await page.setViewportSize(usual);
    await expect.poll(sizes).toEqual(before);
  }
});

test("a group of tools is pulled out, and put back", async ({ page }) => {
  const isIn = (of: string, label: string) =>
    expect(panel(page, of).getByRole("slider", { name: label })).toHaveCount(1);

  // A drag that ends nowhere leaves the group that is open as it is.
  const color = groupTab(page, "Color");
  const at = (await photo(page, name).boundingBox())!;
  await drag(page, color, {
    ...{ x: at.x + at.width / 2, y: at.y + at.height / 2 },
  });
  await page.mouse.up();
  await expect(color).toHaveAttribute("aria-selected", "true");
  await isIn("Edit", "Exposure");

  await drag(page, color, { x: 5, y: 300 });
  await page.mouse.up();
  await expect.poll(async () => (await boxOf(page, "Color")).x).toBe(0);
  await isIn("Color", "Exposure");
  await expect(slider(page, "Exposure")).toHaveCount(1);
  await press(page, "Exposure", "ArrowRight", 2);

  // The step is still with the tools, once.
  await addStep(page, "Radial gradient");
  await expect(slider(page, "Center X")).toHaveCount(1);

  // The search does the same with Crop. Hiding it puts the frame away.
  await search(page, "Open Crop as a panel");
  const frame = panel(page, "Crop");
  await frame.getByRole("button", { name: "More settings" }).click();
  const crop = page.getByRole("img", { name: "Crop frame" });
  await expect(crop).toBeVisible();
  await button(page, "Hide Crop").click();
  await expect(frame).toHaveCount(0);
  await expect(crop).toHaveCount(0);

  await openFolder(page, [{ name, bytes }]);
  await expect.poll(async () => (await boxOf(page, "Color")).x).toBe(0);
  await expect(frame).toHaveCount(0);

  // The search shows it again.
  await search(page, "straighten");
  await expect(frame).toBeVisible();

  // Let go in the middle of the tools, it is a part of them again.
  const tools = await boxOf(page, "Edit");
  await dragPanel(page, "Color", {
    ...{ x: tools.x + tools.width / 2, y: tools.y + tools.height / 2 },
  });
  await isIn("Edit", "Exposure");
  await search(page, "put the panels back");
  await expect(frame).toHaveCount(0);
  await expect(groupTab(page, "Crop")).toBeVisible();
});

test("edits split in branches, blend, move, and join again", async ({
  page,
}) => {
  const seen = () => colorsAt(page, name, middle);
  const original = await seen();
  await addStep(page, "Radial gradient");
  await press(page, "Exposure", "ArrowRight", 10);
  // A veil of red shows until the step does something, which takes green away.
  const green = original.map(([, value]) => value);
  await expect
    .poll(async () => (await seen()).every(([, g], i) => g > green[i]!))
    .toBe(true);
  // Until the last of the presses is drawn, it is not as light as it gets.
  await settled(page, name);
  const alone = await seen();

  await changeStep(page, "Split");
  await expect
    .poll(() => steps(page))
    .toEqual([
      ...[
        "Photo without edits",
        "Global",
        "Radial 1",
        EmptyBranch,
        "Split 1: Add",
      ],
    ]);
  // Nothing is chosen that these could change.
  await expect(slider(page, "Exposure")).toHaveCount(0);
  await addStep(page, "Radial gradient", EmptyBranch);
  await press(page, "Exposure", "ArrowRight", 10);
  await expect.poll(seen).not.toEqual(alone);

  // Two branches that do the same are, at their lightest, one of them.
  await button(page, "Split 1: Add").click();
  await page.getByRole("combobox", { name: "Blend" }).click();
  await page.getByRole("option", { name: "Lighten" }).click();
  await expect(button(page, "Split 1: Lighten")).toBeVisible();
  await expect.poll(seen).toEqual(alone);

  await button(page, "Hide Split 1").click();
  await expect.poll(seen).toEqual(original);
  await button(page, "Show Split 1").click();

  // Out of its branch, which can then be removed.
  await button(page, "Radial 2").click();
  await changeStep(page, "Move later");
  await expect
    .poll(() => steps(page))
    .toEqual([
      ...[
        "Photo without edits",
        "Global",
        "Radial 1",
        EmptyBranch,
        "Split 1: Lighten",
      ],
      "Radial 2",
    ]);
  await button(page, EmptyBranch).click();
  await changeStep(page, "Remove branch");
  await expect
    .poll(() => steps(page))
    .toEqual([...["Photo without edits", "Global", "Radial 1", "Radial 2"]]);

  await button(page, "Original").click();
  await expect.poll(seen).toEqual(original);
  await expect
    .poll(() => steps(page))
    .toEqual(["Photo without edits", "Global"]);
});

test("the graph is dragged at once, and a step once it is held", async ({
  page,
}) => {
  const start = ["Photo without edits", "Global"];
  const order = (...names: string[]) =>
    expect.poll(() => steps(page)).toEqual([...start, ...names]);
  const boxOfStep = async (label: string) =>
    (await button(page, label).boundingBox())!;
  await addStep(page, "Radial gradient");
  await addStep(page, "Linear gradient");
  await order("Radial 1", "Linear 1");

  // By its background: all of it goes along, and nothing else is chosen.
  const radial = await boxOfStep("Radial 1");
  // Away from the left edge: a step that is carried there scrolls the graph,
  // the further the slower the computer, and what comes next would miss.
  const by = await generated(
    "how far the graph is dragged",
    fc.record({
      x: fc.integer({ min: 30, max: 120 }),
      y: fc.integer({ min: -20, max: 20 }),
    }),
  );
  const linear = await boxOfStep("Linear 1");
  // Between the two.
  const from = { x: linear.x - 16, y: linear.y + linear.height / 2 };
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + by.x, from.y + by.y, { steps: 5 });
  await page.mouse.up();
  const moved = await boxOfStep("Radial 1");
  expect(moved.x - radial.x).toBeCloseTo(by.x, 0);
  // It fits from top to bottom, and stays there.
  expect(moved.y - radial.y).toBeCloseTo(0, 0);
  await expect(button(page, "Linear 1")).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  // By a step it is the same, so that nobody moves one by accident.
  const radialNow = await boxOfStep("Radial 1");
  await drag(page, button(page, "Radial 1"), {
    x: radialNow.x + radialNow.width / 2 - by.x,
    y: radialNow.y + radialNow.height / 2 - by.y,
  });
  await expect(page.locator("[data-graph-carried]")).toHaveCount(0);
  await page.mouse.up();
  const back = await boxOfStep("Radial 1");
  expect(back.x - radial.x).toBeCloseTo(0, 0);
  await order("Radial 1", "Linear 1");
  await expect(button(page, "Linear 1")).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  // A step goes in front of another, and is chosen.
  const slot = page.locator("[data-graph-slot]");
  const isHeld = () =>
    expect(page.locator("[data-graph-carried]")).toHaveCount(1);
  await drag(
    page,
    button(page, "Linear 1"),
    {
      x: back.x + 10,
      y: back.y + back.height / 2,
    },
    isHeld,
  );
  await expect(slot).toBeVisible();
  // Until it is let go, it can still stay where it was.
  await page.keyboard.press("Escape");
  await expect(slot).toHaveCount(0);
  await page.mouse.up();
  await order("Radial 1", "Linear 1");
  await drag(
    page,
    button(page, "Linear 1"),
    {
      x: back.x + 10,
      y: back.y + back.height / 2,
    },
    isHeld,
  );
  await page.mouse.up();
  await order("Linear 1", "Radial 1");

  // Into a branch, and with its split.
  await button(page, "Radial 1").click();
  await changeStep(page, "Split");
  await order("Linear 1", "Radial 1", EmptyBranch, "Split 1: Add");
  const empty = await boxOfStep(EmptyBranch);
  await drag(
    page,
    button(page, "Linear 1"),
    {
      x: empty.x + empty.width / 2,
      y: empty.y + empty.height / 2,
    },
    isHeld,
  );
  await page.mouse.up();
  await order("Radial 1", "Linear 1", "Split 1: Add");
  await expect(button(page, "Linear 1")).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  // Let go outside of the graph, it stays.
  await drag(page, button(page, "Linear 1"), { x: empty.x, y: 100 }, isHeld);
  await expect(slot).toHaveCount(0);
  await page.mouse.up();
  await order("Radial 1", "Linear 1", "Split 1: Add");
});

test("the photos of the Library are a panel to put anywhere", async ({
  page,
}) => {
  await enter(page, "Library");
  // By itself, it already has the tab to take it by.
  await expect(tab(page, "Photos")).toBeVisible();

  await openPanel(page, "Info");
  const info = () => boxOf(page, "Info");
  expect((await boxOf(page, "Photos")).x).toBeLessThan((await info()).x);
  const { width, height } = page.viewportSize()!;
  await dragPanel(page, "Photos", { x: width - 5, y: height / 2 });
  const isAfterInfo = async () =>
    (await boxOf(page, "Photos")).x > (await info()).x;
  await expect.poll(isAfterInfo).toBe(true);

  // It stays there the next time, with its photos.
  await page.reload();
  await expect(allPhotos(page).getByRole("img").first()).toBeVisible();
  expect(await isAfterInfo()).toBe(true);
});
