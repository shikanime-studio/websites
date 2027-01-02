import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { expectFitting } from "@shikanime-studio/config/fitting";
import { generated } from "@shikanime-studio/config/generated";
import {
  expectFitForPhone,
  tabsOf,
  testOnPhones,
} from "@shikanime-studio/config/phone-page";
import {
  chooseInNavbar,
  openSettings,
} from "@shikanime-studio/config/settings-page";
import * as fc from "fast-check";
import { button } from "../testings/controls";
import {
  addStep,
  changeStep,
  EmptyBranch,
  expectPlace,
  fixture,
  openDetails,
  openFolder,
  openOnPhone,
  openPhoto,
  openWatermark,
  pageTab,
  photo,
  slider,
  toAllPhotos,
  toolButton,
  unfold,
  versions,
} from "../testings/folder";

/** Editing on a phone held upright, with fingers only. */

const camera = fixture("_DSC0385.JPG");
const other = fixture("_DSC0455.JPG");

test.use({
  viewport: { width: 390, height: 700 },
  hasTouch: true,
  isMobile: true,
});

testOnPhones([
  "/",
  "/settings",
  "/settings?section=shortcuts",
  "/modules",
  "/modules/light",
  "/modules/swirl",
  "/legal/privacy",
  "/modules/send",
  "/modules/review",
  "/whats-new",
]);

/** A finger that goes down, moves in steps, and lifts, as the browser sees it. */
async function swipe(
  page: Page,
  from: { x: number; y: number },
  by: { x: number; y: number },
  /** What the finger waits for before it moves. */
  isHeld?: () => Promise<void>,
) {
  const client = await page.context().newCDPSession(page);
  const touch = (
    type: "touchStart" | "touchMove" | "touchEnd",
    touchPoints: Array<{ x: number; y: number }>,
  ) => client.send("Input.dispatchTouchEvent", { type, touchPoints });
  await touch("touchStart", [from]);
  await isHeld?.();
  const steps = 10;
  for (let i = 1; i <= steps; i++) {
    await touch("touchMove", [
      { x: from.x + (by.x * i) / steps, y: from.y + (by.y * i) / steps },
    ]);
  }
  await touch("touchEnd", []);
}

const middleOf = async (page: Page, name: string) => {
  const box = (await slider(page, name).boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};

const tab = (page: Page, name: string) =>
  page
    .getByRole("navigation", { name: "Workspaces" })
    .getByRole("button", { name });
/** What a phone has for one photo, in a row under it. */
const Groups = ["Crop", "Color", "People", "Repair", "Effects", "Export"];

test("a workspace opens under the photo, and a second tap closes it", async ({
  page,
}) => {
  await openFolder(page, [camera]);
  const shown = photo(page, camera.name);
  const height = async () => (await shown.boundingBox())!.height;
  const { width, height: bottom } = page.viewportSize()!;
  await expect(button(page, `Select ${camera.name}`)).toBeVisible();

  await tab(page, "Color").tap();
  const sheet = page.getByRole("region", { name: "Color" });
  await expect(slider(page, "Exposure")).toBeVisible();
  const [above, tools, tabs] = [
    (await shown.boundingBox())!,
    (await sheet.boundingBox())!,
    (await tab(page, "Color").boundingBox())!,
  ];
  expect(above.y + above.height).toBeLessThanOrEqual(tools.y);
  expect(tools.width).toBe(width);
  const pages = (await pageTab(page, "Photos").boundingBox())!;
  // A line of one pixel is between them.
  expect(tabs.y + tabs.height).toBeCloseTo(pages.y - 1, 0);
  expect(pages.y + pages.height).toBeCloseTo(bottom, 0);
  const small = await height();

  await unfold(page, "Curve");
  await expect(slider(page, "Curve midtones")).toBeVisible();

  await tab(page, "Color").tap();
  await expect(sheet).toHaveCount(0);
  await expect.poll(height).toBeGreaterThan(small + 50);
  // Back is the way back, and the tool in hand is still there.
  await page.goBack();
  await expect(slider(page, "Curve midtones")).toBeVisible();
});

test("a finger moves a photo up close, and turns to no other", async ({
  page,
}) => {
  await openFolder(page, [camera, other]);
  const shown = photo(page, camera.name);
  const whole = (await shown.boundingBox())!;
  const from = {
    x: whole.x + whole.width / 2,
    y: whole.y + whole.height / 2,
  };
  await button(page, "Full size").tap();
  await expect(button(page, "Fit")).toBeVisible();
  const close = (await shown.boundingBox())!;
  // Further than its edge goes, which would turn a photo that shows whole.
  await swipe(page, from, { x: -150, y: 40 });
  await expect
    .poll(async () => {
      const now = (await shown.boundingBox())!;
      return Math.hypot(now.x - close.x + 150, now.y - close.y - 40);
    })
    .toBeLessThan(2);
  // Chrome takes a tap right after a swipe for the end of it, and not a press.
  await expect(async () => {
    const fit = button(page, "Fit");
    if (await fit.isVisible()) await fit.tap();
    await expect(fit).toHaveCount(0, { timeout: 1000 });
  }).toPass();
  await expect
    .poll(async () => (await shown.boundingBox())!.x)
    .toBeCloseTo(whole.x, 0);
  await swipe(page, from, { x: -100, y: 0 });
  await expect(photo(page, other.name)).toBeVisible();
});

test("with the hand, a finger moves a whole photo and turns to no other", async ({
  page,
}) => {
  await openFolder(page, [camera, other]);
  const shown = photo(page, camera.name);
  const whole = (await shown.boundingBox())!;
  const from = {
    x: whole.x + whole.width / 2,
    y: whole.y + whole.height / 2,
  };
  const by = { x: -120, y: 30 };
  await button(page, "Move the photo").tap();
  await swipe(page, from, by);
  await expect
    .poll(async () => {
      const now = (await shown.boundingBox())!;
      return Math.hypot(now.x - whole.x - by.x, now.y - whole.y - by.y);
    })
    .toBeLessThan(2);

  // Chrome takes a tap right after a swipe for the end of it, and not a press.
  const select = button(page, "Select");
  await expect(async () => {
    await select.tap();
    await expect(select).toHaveAttribute("aria-pressed", "true", {
      timeout: 1000,
    });
  }).toPass();
  await button(page, "Fit").tap();
  await swipe(page, from, { x: -100, y: 0 });
  await expect(photo(page, other.name)).toBeVisible();
});

test("the Crop tab starts cropping, and leaving it ends that", async ({
  page,
}) => {
  await openFolder(page, [camera]);
  const frame = page.getByRole("img", { name: "Crop frame" });
  await tab(page, "Crop").tap();
  await expect(slider(page, "Straighten")).toBeVisible();
  await expect(page.getByRole("combobox", { name: "Framing" })).toBeVisible();
  await expect(frame).toBeVisible();

  await tab(page, "Repair").tap();
  await expect(frame).toHaveCount(0);
  await expect(slider(page, "Spot size")).toBeVisible();
  await tab(page, "Color").tap();
  await expect(slider(page, "Exposure")).toBeVisible();
  await tab(page, "Crop").tap();
  await expect(frame).toBeVisible();
});

test("edits branch with a thumb, and go back in the versions", async ({
  page,
}) => {
  await openFolder(page, [camera]);
  await tab(page, "Color").tap();
  await addStep(page, "Radial gradient");
  // Where it goes comes first.
  await expect(slider(page, "Center X")).toBeVisible();
  await changeStep(page, "Split");
  await expect(button(page, EmptyBranch)).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await addStep(page, "Linear gradient", EmptyBranch);
  await expect(button(page, "Linear 1")).toBeInViewport();
  await button(page, "Split 1: Add").tap();
  await expect(page.getByRole("combobox", { name: "Blend" })).toBeVisible();
  await expect(toolButton(page, "Light")).toHaveCount(0);

  await button(page, "Versions").tap();
  await button(page, "Original").tap();
  await expect(button(page, "Radial 1")).toHaveCount(0);
});

test("the library is all photos, and tells of one when asked", async ({
  page,
}) => {
  await openFolder(page, [camera, other]);
  await pageTab(page, "Photos").tap();
  await expect(page.getByRole("group", { name: "Photos tools" })).toHaveCount(
    0,
  );
  await page
    .getByRole("checkbox", { name: `Choose ${other.name}`, exact: true })
    .tap();
  await openDetails(page);
  await expect(page.getByRole("group", { name: "Photos tools" })).toContainText(
    other.name,
  );
  await openOnPhone(page, "Color");
  await expect(photo(page, other.name)).toBeVisible();
});

test("a phone that can't open folders is only told where one is asked for", async ({
  page,
}) => {
  await openFolder(page, [camera, other]);
  await page.evaluate(() => {
    Reflect.deleteProperty(window, "showDirectoryPicker");
    Reflect.deleteProperty(Window.prototype, "showDirectoryPicker");
  });
  await pageTab(page, "Photos").tap();
  const add = button(page, "Add photos");
  await expect(add).toBeVisible();
  const warning = page.getByText("Not in this browser");
  await expect(warning).toHaveCount(0);
  await add.tap();
  await expect(
    page.getByRole("dialog", { name: "Add photos" }).getByRole("button", {
      name: "Choose photos",
    }),
  ).toBeVisible();
  await expect(warning).toHaveCount(1);
});

test("a project opens with all photos, and a tap on one opens it", async ({
  page,
}) => {
  await openFolder(page, [camera, other]);
  await page.locator(".studio-brand__home").tap();
  await button(page, "Open shoot").tap();
  await expectPlace(page, "all");
  await expect(button(page, `Select ${camera.name}`)).toHaveAttribute(
    "aria-current",
    "true",
  );
  const chosen = button(page, `Select ${other.name}`);
  await chosen.tap();
  await expectPlace(page);
  await expect(photo(page, other.name)).toBeVisible();
});

test("a finger moves a slider across, and scrolls the tools up", async ({
  page,
}) => {
  await openFolder(page, [camera]);
  await tab(page, "Crop").tap();
  const straighten = slider(page, "Straighten");
  await expect(straighten).toHaveAttribute("aria-valuenow", "0");
  // The tools slide in, and a finger must not miss the slider meanwhile.
  await straighten.scrollIntoViewIfNeeded();

  await swipe(page, await middleOf(page, "Straighten"), { x: 80, y: 6 });
  const value = async () =>
    Number(await straighten.getAttribute("aria-valuenow"));
  await expect.poll(value).toBeGreaterThan(5);

  const place = async () => (await straighten.boundingBox())!.y;
  const [turned, y] = [await value(), await place()];
  const { width } = page.viewportSize()!;
  await swipe(page, { x: width / 4, y: y - 20 }, { x: 0, y: -120 });
  await expect.poll(place).toBeLessThan(y - 50);
  expect(await value()).toBe(turned);
});

test("a finger that sweeps across a photo goes to the next", async ({
  page,
}) => {
  await openFolder(page, [camera, other]);
  const box = (await photo(page, camera.name).boundingBox())!;
  const middle = { x: box.x + box.width / 2, y: box.y + box.height / 2 };

  await swipe(page, middle, { x: -20, y: -90 });
  await expect(photo(page, camera.name)).toBeVisible();

  await swipe(page, middle, { x: -120, y: 10 });
  await expect(photo(page, other.name)).toBeVisible();
  await swipe(page, middle, { x: 120, y: 10 });
  await expect(photo(page, camera.name)).toBeVisible();
});

test("each workspace has all of its tools on a phone", async ({ page }) => {
  await openFolder(page, [camera]);
  /** The tools by their names, and something that is in each. */
  const Tools = {
    Library: {
      Info: "584 × 876",
      Metadata: "Keywords",
      Camera: "f/4",
      Project: "shoot",
    },
    Crop: { Crop: "Framing", Lens: "Distortion" },
    Color: {
      Light: "Exposure",
      Color: "Vibrance",
      Curve: "Curve midtones",
      "Color mixer": "Red hue",
      "Color wheels": "Lift hue",
      Levels: "R",
      Waveform: "R",
      Parade: "R",
      Vectorscope: "H",
    },
    People: {
      "Skin and eyes": "Softer lines",
      Makeup: "Makeup hue",
      "Hair and clothes": "Shine width",
      "Face and body": "Hip width",
    },
    Repair: {
      Heal: "Spot size",
      Shape: "Ring size",
      Fill: "Paint a part to fill",
    },
    Effects: {
      Detail: "Clarity",
      "Vignette and grain": "Grain roughness",
      Backdrop: "Darker below",
      Relight: "Darken the scene",
      "Pixel sort": "Length",
      "Your effects": "Add effect",
    },
    Export: { Watermark: "None" },
  };
  for (const [workspace, tools] of Object.entries(Tools)) {
    await openOnPhone(page, workspace);
    if (workspace === "Library") await openDetails(page);
    const called = workspace === "Library" ? "Photos" : workspace;
    const sheet = page.getByRole("region", { name: called, exact: true });
    // All of them are in one list, and none is behind a tab.
    await expect(sheet.getByRole("tab")).toHaveCount(0);
    const group = page.getByRole("group", { name: `${called} tools` });
    if (workspace === "Export") await openWatermark(page);
    else
      await expect(
        group.locator("[data-tool] button .studio-label"),
      ).toHaveText(Object.keys(tools));
    for (const [name, inside] of Object.entries(tools)) {
      if (workspace !== "Export") await unfold(page, name);
      await expect(
        group.getByText(inside, { exact: true }).first(),
      ).toBeVisible();
    }
  }
});

test("each scope is among the tools, and drawn once it is open", async ({
  page,
}) => {
  await openFolder(page, [camera]);
  await tab(page, "Color").tap();
  const pictures: Readonly<Record<string, string>> = {
    Levels: "Histogram",
    Waveform: "Waveform",
    Parade: "RGB parade",
    Vectorscope: "Vectorscope",
  };
  const names = Object.keys(pictures);
  const order = await generated(
    "the order they are tapped in",
    fc.shuffledSubarray(names, { minLength: names.length }),
  );
  for (const name of order) {
    await unfold(page, name);
    for (const [other, picture] of Object.entries(pictures)) {
      const drawn = page.getByRole("img", { name: picture, exact: true });
      await expect(drawn).toHaveCount(other === name ? 1 : 0);
    }
    const shown = page.getByRole("img", { name: pictures[name]!, exact: true });
    await shown.scrollIntoViewIfNeeded();
    await expect(shown).toBeInViewport({ ratio: 0.99 });
    // The photo that they are about is still in sight.
    const photoBox = await photo(page, camera.name).boundingBox();
    expect(photoBox!.height).toBeGreaterThan(100);
    await toolButton(page, name).tap();
  }
});

test("a finger moves the graph, and one that stays moves a step", async ({
  page,
}) => {
  await openFolder(page, [camera]);
  await tab(page, "Color").tap();
  await addStep(page, "Radial gradient");
  await addStep(page, "Linear gradient");
  const step = (name: string) => button(page, name);
  const boxOf = async (name: string) => (await step(name).boundingBox())!;
  const middle = async (name: string) => {
    const { x, y, width, height } = await boxOf(name);
    return { x: x + width / 2, y: y + height / 2 };
  };
  await expect(step("Linear 1")).toBeInViewport({ ratio: 1 });
  /**
   * Where a step is once the graph no longer glides. A finger that lands on it
   * before that goes on scrolling, whatever the page wants.
   */
  const rest = async (name: string) => {
    let last = { x: Number.NaN, y: Number.NaN };
    await expect
      .poll(
        async () => {
          const [now, was] = [await middle(name), last];
          last = now;
          return now.x === was.x;
        },
        { intervals: [500] },
      )
      .toBe(true);
    return last;
  };

  // Quickly, it scrolls, also when it starts on a step.
  const before = await rest("Linear 1");
  await swipe(page, before, { x: 110, y: 0 });
  await expect
    .poll(async () => (await middle("Linear 1")).x)
    .toBeGreaterThan(before.x + 40);
  // A finger that comes down to stop it, and stays, takes no step along.
  await swipe(page, before, { x: 20, y: 0 });
  await swipe(page, before, { x: 0, y: 0 }, async () => {
    await page.waitForTimeout(700);
    await expect(page.locator("[data-graph-carried]")).toHaveCount(0);
  });
  // Enough of it to put a finger on.
  await expect(step("Radial 1")).toBeInViewport({ ratio: 0.6 });
  const isFirst = async (name: string, other: string) =>
    (await boxOf(name)).x < (await boxOf(other)).x;
  expect(await isFirst("Radial 1", "Linear 1")).toBe(true);

  // Once it is picked up, it goes past the other.
  const from = await rest("Radial 1");
  const to = await middle("Linear 1");
  await swipe(page, from, { x: to.x + 60 - from.x, y: 0 }, async () => {
    await expect(page.locator("[data-graph-carried]")).toHaveCount(1);
    // While it is only held, close to the edge, the graph stays.
    expect((await rest("Linear 1")).x).toBeCloseTo(to.x, 0);
  });
  await expect.poll(() => isFirst("Linear 1", "Radial 1")).toBe(true);
  await expect(step("Radial 1")).toHaveAttribute("aria-pressed", "true");
  await expect(step("Radial 1")).toBeInViewport({ ratio: 1 });
});

test("a finger bends the tone curve, and a button takes the point away", async ({
  page,
}) => {
  await openFolder(page, [camera]);
  await tab(page, "Color").tap();
  await unfold(page, "Curve");
  const plot = page.getByRole("group", { name: "Tone curve", exact: true });
  const points = plot.getByRole("slider");
  await expect(points).toHaveCount(2);
  // A finger on it can't scroll, so all of it is there from the start.
  await expect(plot).toBeInViewport({ ratio: 1 });
  const box = (await plot.boundingBox())!;
  const middle = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  await swipe(page, middle, { x: -box.width * 0.1, y: -box.height * 0.2 });
  await expect(points).toHaveCount(3);
  await expect(points.nth(1)).toHaveAttribute(
    "aria-valuetext",
    /^From 0\.(39|40) to 0\.7[12]$/,
  );
  // The strip of tones under it has such a button too.
  await button(page, "Remove the point").first().tap();
  await expect(points).toHaveCount(2);
});

test("a finger picks a brightness from the photo for the curve", async ({
  page,
}) => {
  await openFolder(page, [camera]);
  await tab(page, "Color").tap();
  await unfold(page, "Curve");
  const points = page
    .getByRole("group", { name: "Tone curve", exact: true })
    .getByRole("slider");
  await button(page, "Pick from the photo").tap();
  await expect(page.getByText("Drag a color in the photo")).toBeVisible();
  await photo(page, camera.name).tap();
  await expect(points).toHaveCount(3);
  // It is on the line, so the photo is as it was.
  const said = await points.nth(1).getAttribute("aria-valuetext");
  const [, from, to] = /^From ([\d.]+) to ([\d.]+)$/.exec(said ?? "") ?? [];
  expect(Math.abs(Number(from) - Number(to))).toBeLessThan(0.02);
});

test("the header fits any phone beside a photo, with or without a connection", async ({
  context,
  page,
}) => {
  await openFolder(page, [camera]);
  const between = await generated(
    "The width of the phone",
    fc.integer({ min: 321, max: 479 }),
  );
  const expectFit = async () => {
    for (const width of [320, between, 390]) {
      await page.setViewportSize({ width, height: 640 });
      await expectFitForPhone(page);
      // The way in is the last key, so nothing pushed it out of sight.
      await expect(
        page.getByRole("banner").getByRole("button", { name: "Sign in" }),
      ).toBeInViewport({ ratio: 0.99 });
    }
  };
  await expectFit();
  await context.setOffline(true);
  await expectFit();
});

test("the tools fit the narrowest phone", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await openFolder(page, [camera]);
  await expectFitForPhone(page);
  await toAllPhotos(page);
  await expect(pageTab(page, "Photos")).toHaveAttribute("aria-current", "page");
  await expectFitForPhone(page);
  await openPhoto(page);
  for (const workspace of Groups) {
    await tab(page, workspace).tap();
    await expect(tab(page, workspace)).toHaveAttribute("aria-expanded", "true");
    await expectFitForPhone(page);
  }
  // The most choices that a tool has.
  await tab(page, "Color").tap();
  await unfold(page, "Curve");
  const last = page.getByRole("radio", { name: "Blue", exact: true });
  await last.scrollIntoViewIfNeeded();
  await expect(last).toBeInViewport({ ratio: 1 });
  await expectFitForPhone(page);
});

test("the pages under the thumb stay the same, in the editor and out of it", async ({
  page,
}) => {
  await openFolder(page, [camera]);
  const own = await tabsOf(page);
  expect(own).toHaveLength(2);
  await expect(pageTab(page, "Photos")).toHaveAttribute("aria-current", "page");
  for (const workspace of Groups) {
    await tab(page, workspace).tap();
    await expect(tab(page, workspace)).toHaveAttribute("aria-expanded", "true");
    expect(await tabsOf(page)).toEqual(own);
  }
  // A second tap leaves only the photo.
  await tab(page, "Export").tap();
  await expect(tab(page, "Export")).toHaveAttribute("aria-expanded", "false");
  await pageTab(page, "Photos").tap();
  await expect(tab(page, "Color")).toHaveCount(0);
  expect(await tabsOf(page)).toEqual(own);
  await openPhoto(page);
  await openSettings(page);
  // The address changes first, while the tabs still lead on from the photo.
  await expect(
    page.getByRole("heading", { level: 1, name: "Settings" }),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/settings/);
  expect(await tabsOf(page)).toEqual(own);
  // From there it leads right back to the photo.
  await pageTab(page, "Photos").tap();
  await expect(photo(page, camera.name)).toBeVisible();
});

for (const [language, projects] of [
  ["English", "Projects"],
  ["Français", "Projets"],
  ["日本語", "プロジェクト"],
] as const) {
  test(`the projects are the first tab everywhere, in ${language}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await openFolder(page, [camera]);
    await chooseInNavbar(page, language);
    const bar = page.locator("nav.studio-tabs");
    const first = bar.locator(":scope > *").first();
    await expect(first).toHaveText(projects);
    // The projects and the photos.
    await expect(bar.locator(":scope > *")).toHaveCount(2);
    const names = bar.locator(".studio-tab span");
    // The bar may still give way to that of the next page, and be nowhere.
    const gaps = () =>
      names.evaluateAll((all) => {
        const boxes = all.map((name) => name.getBoundingClientRect());
        return boxes.slice(1).map(({ left }, at) => left - boxes[at]!.right);
      });
    await expect
      .poll(async () => (await gaps()).every((gap) => gap > 2))
      .toBe(true);
    await expectFitForPhone(page);

    await first.tap();
    await expect(page).toHaveURL("/");
    await expect(first).toHaveAttribute("aria-current", "page");
    await expect(
      page.getByRole("main").getByText("shoot", { exact: true }).first(),
    ).toBeVisible();
  });
}

test("the tabs of a project wait until one is open", async ({ page }) => {
  await page.goto("/");
  const bar = page.getByRole("navigation", { name: "Fade on a phone" });
  await expect(bar.getByRole("link", { name: "Projects" })).toBeVisible();
  await expect(bar.getByRole("link", { name: "Photos" })).toBeDisabled();

  await openFolder(page, [camera]);
  await bar.getByRole("link", { name: "Projects" }).tap();
  await bar.getByRole("link", { name: "Photos" }).tap();
  await expect(photo(page, camera.name)).toBeVisible();
  await expect(pageTab(page, "Photos")).toHaveAttribute("aria-current", "page");
});

test("a version gets a name with two taps, in a list of what changed", async ({
  page,
}) => {
  const title = await generated("title", fc.stringMatching(/^[a-z]{3,12}$/));
  await openFolder(page, [camera]);
  await tab(page, "Color").tap();
  await addStep(page, "Radial gradient");
  await button(page, "Versions").tap();
  const row = versions(page).first();
  const name = row.getByText("Add Radial 1");
  await name.tap();
  await name.tap();
  const field = row.getByRole("textbox", { name: "Name of Add Radial 1" });
  await field.fill(title);
  await field.press("Enter");
  await expect(
    row.getByRole("button", { name: title, exact: true }),
  ).toBeVisible();
  await expect(row.getByRole("list")).toHaveText("Add Radial 1");
  await expectFitForPhone(page);
});

test("has undo and redo at the top, which fingers have no keys for", async ({
  page,
}) => {
  await openFolder(page, [camera]);
  const undo = button(page, "Undo");
  const redo = button(page, "Redo");
  await expect(undo).toBeDisabled();
  const before = await undo.boundingBox();
  await tab(page, "Color").tap();
  await addStep(page, "Radial gradient");
  await undo.tap();
  await expect(redo).toBeEnabled();
  await expect(undo).toBeDisabled();
  await redo.tap();
  await expect(redo).toBeDisabled();
  expect(await undo.boundingBox()).toEqual(before);
  await expectFitForPhone(page);
});

test("in French, the tools scroll on a narrow phone and none is cut", async ({
  page,
}) => {
  await openFolder(page, [camera]);
  await chooseInNavbar(page, "Français");
  await page.setViewportSize({ width: 320, height: 568 });
  const tools = page.getByRole("navigation", { name: "Espaces de travail" });
  const row = tools.locator("[data-studio-more]");
  const last = tools.getByRole("button", { name: "Demander" });
  await expect(row).toHaveAttribute("data-studio-more", "after");
  await last.scrollIntoViewIfNeeded();
  await expect(row).toHaveAttribute("data-studio-more", "before");
  // A bit of a pixel is lost to rounding.
  await expect(last).toBeInViewport({ ratio: 0.99 });

  await tools.getByRole("button", { name: "Couleur" }).tap();
  await expect(slider(page, "Exposition")).toBeVisible();
  await expectFitting(page);
});
