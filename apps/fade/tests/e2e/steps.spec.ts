import type { Locator, Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import * as fc from "fast-check";
import { button, graph } from "../testings/controls";
import {
  addStep,
  changeStep,
  enter,
  fixture,
  openFolder,
  openRetouches,
  photo,
  picture,
  press,
  settled,
  slider,
  versions,
} from "../testings/folder";

/** Each edit as a step of the graph, with its name and its picture. */

const camera = fixture("_DSC0385.JPG");
const names = fc
  .stringMatching(/^[A-Z][a-z]{3,9}$/)
  .map((text) => `My ${text}`);

const nameField = (page: Page) =>
  page.getByRole("textbox", { name: "Step name" });

/** The step itself. Versions and tools can have the same name. */
const step = (page: Page, name: string) =>
  graph(page).getByRole("button", { name, exact: true });

/** The steps after the photo and the global one, as they are called. */
const added = (page: Page) =>
  graph(page)
    .locator("[aria-pressed]")
    .evaluateAll((nodes) =>
      nodes
        .sort(
          (a, b) => a.getBoundingClientRect().x - b.getBoundingClientRect().x,
        )
        .map((node) => node.getAttribute("aria-label"))
        .slice(2),
    );
const hasSteps = (page: Page, ...wanted: readonly string[]) =>
  expect.poll(() => added(page)).toEqual(wanted);

/** The size of each small picture there, from the left, and how light it is. */
const picturesIn = (place: Locator) =>
  place.locator("canvas").evaluateAll((canvases) =>
    canvases
      .filter((canvas) => canvas instanceof HTMLCanvasElement)
      .sort((a, b) => a.getBoundingClientRect().x - b.getBoundingClientRect().x)
      .map((canvas) => {
        const { width, height } = canvas;
        const { data } = canvas
          .getContext("2d")!
          .getImageData(0, 0, width, height);
        let sum = 0;
        for (let i = 0; i < data.length; i += 4) sum += data[i + 1]!;
        return { light: sum / (width * height), isWide: width > height };
      }),
  );

test("a step holds all that is moved while it is chosen, until another is added", async ({
  page,
}) => {
  const moves = await generated(
    "sliders to move",
    fc.record({
      first: fc.shuffledSubarray(
        ["Exposure", "Contrast", "Highlights", "Temperature", "Saturation"],
        { minLength: 2, maxLength: 4 },
      ),
      by: fc.integer({ min: 2, max: 6 }),
    }),
  );
  await openFolder(page, [camera]);
  const set = new Map<string, string>();
  for (const label of moves.first) {
    await press(page, label, "ArrowRight", moves.by);
    set.set(label, (await slider(page, label).getAttribute("aria-valuenow"))!);
    expect(set.get(label)).not.toBe("0");
  }
  const hasAll = async () => {
    for (const [label, value] of set) {
      await expect(slider(page, label)).toHaveAttribute("aria-valuenow", value);
    }
  };
  await hasAll();
  await hasSteps(page);
  await expect(step(page, "Global")).toHaveAttribute("aria-pressed", "true");

  // Another set of edits for the whole photo, apart from the first.
  await addStep(page, "Whole photo");
  await hasSteps(page, "Whole photo 1");
  for (const label of moves.first) {
    await expect(slider(page, label)).toHaveAttribute("aria-valuenow", "0");
    await press(page, label, "ArrowLeft", moves.by);
  }
  await hasSteps(page, "Whole photo 1");
  await step(page, "Global").click();
  await hasAll();
  await step(page, "Whole photo 1").click();
  await button(page, "Remove Whole photo 1").click();
  await hasSteps(page);
  await hasAll();
});

test("the crop is a step of its own, wherever one is in the graph", async ({
  page,
}) => {
  await openFolder(page, [camera]);
  await press(page, "Exposure", "ArrowRight", 4);
  await enter(page, "Crop");
  await button(page, "Turn right").click();
  await hasSteps(page, "Crop");
  // What was chosen stays so, for the edits after it.
  await expect(step(page, "Global")).toHaveAttribute("aria-pressed", "true");
  await expect(versions(page).first()).toContainText("Crop");
  const isTall = async () => {
    const [width = 0, height = 0] = await photo(page, camera.name).evaluate(
      (shown) =>
        shown instanceof HTMLCanvasElement ? [shown.width, shown.height] : [],
    );
    return height > width;
  };
  await expect.poll(isTall).toBe(false);
  // It covers all of the photo, so it has no mask and no opacity.
  await step(page, "Crop").click();
  await expect(slider(page, "Opacity")).toHaveCount(0);

  await step(page, "Hide Crop").click();
  await expect.poll(isTall).toBe(true);
  await step(page, "Show Crop").click();
  await expect.poll(isTall).toBe(false);

  // From another step, it is still the same crop that turns.
  await step(page, "Global").click();
  await button(page, "Turn right").click();
  await hasSteps(page, "Crop");
  await expect.poll(isTall).toBe(true);

  // Edits don't go into it, but on in the last step that is for them.
  await step(page, "Crop").click();
  await enter(page, "Color");
  await expect(
    page.getByText("This step is for the whole photo."),
  ).toBeVisible();
  await expect(slider(page, "Exposure")).toHaveAttribute(
    "aria-valuenow",
    "0.2",
  );
  await press(page, "Exposure", "ArrowRight", 2);
  await hasSteps(page, "Crop");
  await expect(step(page, "Global")).toHaveAttribute("aria-pressed", "true");
  await step(page, "Crop").click();
  await button(page, "Remove Crop").click();
  await hasSteps(page);
});

test("a step is given another name by mouse and by keys", async ({ page }) => {
  const [first, second, third] = await generated(
    "names of a step",
    fc.uniqueArray(names, { minLength: 3, maxLength: 3 }),
  );
  await openFolder(page, [camera]);
  await addStep(page, "Whole photo");
  await press(page, "Exposure", "ArrowRight", 4);

  await step(page, "Whole photo 1").dblclick();
  await expect(nameField(page)).toBeFocused();
  await expect(nameField(page)).toHaveValue("Whole photo 1");
  await nameField(page).fill(first!);
  await page.keyboard.press("Enter");
  await hasSteps(page, first!);
  // Its sliders still go on in it.
  await press(page, "Exposure", "ArrowRight", 1);
  await hasSteps(page, first!);

  await step(page, first!).press("F2");
  await nameField(page).fill(second!);
  await page.keyboard.press("Escape");
  await hasSteps(page, first!);
  await changeStep(page, "Rename");
  await nameField(page).fill(third!);
  // Going elsewhere keeps what was typed.
  await slider(page, "Contrast").focus();
  await hasSteps(page, third!);

  // In a graph that is wider than its panel, it is the one that was clicked.
  const more = [
    "Whole photo 1",
    "Whole photo 2",
    "Whole photo 3",
    "Whole photo 4",
  ] as const;
  for (const _ of more) await addStep(page, "Whole photo");
  await hasSteps(page, third!, ...more);
  await step(page, more[0]).dblclick();
  await expect(nameField(page)).toHaveValue(more[0]);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(700);
  await page.reload();
  await hasSteps(page, third!, ...more);
});

test("each step shows the photo with all before it", async ({ page }) => {
  await openFolder(page, [camera]);
  await addStep(page, "Whole photo");
  await press(page, "Exposure", "ArrowRight", 20);
  await enter(page, "Crop");
  await button(page, "Turn right").click();
  await enter(page, "Effects");
  await addStep(page, "Whole photo");
  await press(page, "Vignette", "Home");
  await hasSteps(page, "Whole photo 1", "Crop", "Whole photo 2");
  // The photo, the global step, and the three that were added.
  const seen = async () => {
    const list = await picturesIn(graph(page));
    return list.length === 5 ? list : null;
  };
  await expect
    .poll(async () => (await seen())?.map((one) => one.isWide))
    .toEqual([false, false, false, true, true]);
  await expect
    .poll(async () => {
      const [start, global, lit, turned, dark] = (await seen())!;
      return [
        Math.abs(start!.light - global!.light) < 1,
        lit!.light > start!.light + 5,
        Math.abs(turned!.light - lit!.light) < 4,
        dark!.light < turned!.light - 5,
      ];
    })
    .toEqual([true, true, true, true]);
  await settled(page, camera.name);

  // Hidden, it is in none of those after it either.
  await step(page, "Hide Whole photo 1").click();
  await expect
    .poll(async () => {
      const [start, , lit, turned] = (await seen())!;
      return [lit!, turned!].every(
        ({ light }) => Math.abs(light - start!.light) < 4,
      );
    })
    .toBe(true);
});

test("the first node shows the photo without edits, until something is done", async ({
  page,
}) => {
  const [lit, more] = await generated(
    "lights",
    fc.tuple(fc.integer({ min: 8, max: 16 }), fc.integer({ min: 1, max: 4 })),
  );
  await openFolder(page, [camera]);
  const raw = await settled(page, camera.name);
  await press(page, "Exposure", "ArrowRight", lit);
  await expect.poll(() => picture(page, camera.name)).not.toBe(raw);
  const edited = await settled(page, camera.name);
  const count = await versions(page).count();

  const first = step(page, "Photo without edits");
  const notice = button(page, "Show edits");
  await first.click();
  await expect(first).toHaveAttribute("aria-pressed", "true");
  await expect.poll(() => picture(page, camera.name)).toBe(raw);
  await expect(notice).toBeVisible();
  await first.press("Enter");
  await expect(notice).toHaveCount(0);
  await expect.poll(() => picture(page, camera.name)).toBe(edited);

  await first.click();
  await expect.poll(() => picture(page, camera.name)).toBe(raw);
  await notice.click();
  await expect.poll(() => picture(page, camera.name)).toBe(edited);
  // Looking changed nothing.
  await hasSteps(page);
  await expect(versions(page)).toHaveCount(count);

  await first.click();
  await expect.poll(() => picture(page, camera.name)).toBe(raw);
  await press(page, "Exposure", "ArrowRight", more);
  await expect(notice).toHaveCount(0);
  await expect(step(page, "Global")).toHaveAttribute("aria-pressed", "true");
  await expect.poll(() => picture(page, camera.name)).not.toBe(raw);
});

test("the steps are in the middle of their panel from the start", async ({
  page,
}) => {
  const [first, second] = await generated(
    "sizes of a window",
    fc.uniqueArray(
      fc.record({
        // Narrower, the graph is longer than the panel.
        width: fc.integer({ min: 1240, max: 1920 }),
        height: fc.integer({ min: 760, max: 1080 }),
      }),
      { minLength: 2, maxLength: 2, selector: ({ width }) => width },
    ),
  );
  /** How far the graph is from the middle of the panel. */
  const aside = async () => {
    const panel = (await page
      .getByRole("region", { name: "Steps" })
      .filter({ has: graph(page) })
      .last()
      .boundingBox())!;
    const [start, next] = await Promise.all([
      step(page, "Photo without edits").boundingBox(),
      button(page, "Add step").boundingBox(),
    ]);
    const end = next!.x + next!.width;
    return Math.abs((start!.x + end) / 2 - (panel.x + panel.width / 2));
  };
  await page.setViewportSize(first!);
  await openFolder(page, [camera]);
  await expect.poll(aside).toBeLessThan(2);
  await page.setViewportSize(second!);
  await expect.poll(aside).toBeLessThan(2);
});

test("the next node of the graph is a step to add, of a part or as a retouch", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openFolder(page, [camera]);
  const menu = page.getByRole("menuitem");
  await button(page, "Add step").click();
  await expect(menu).toHaveText([
    ...["Whole photo", "Linear gradient", "Radial gradient", "Brush"],
    ...["People", "Color range", "Split", "Fill"],
    ...["Retouch people", "Makeup", "Backdrop", "Cosplay"],
  ]);
  await expect(menu.last()).toBeInViewport({ ratio: 1 });
  // All of them are seen at once, or the end of the list would look like the last.
  await openRetouches(page, "Add skin retouch");
  for (const name of ["Add skin retouch", "Change the shape of bodies"]) {
    await expect(menu.filter({ hasText: name })).toBeInViewport({ ratio: 1 });
  }
  await page.keyboard.press("Escape");
  await openRetouches(page, "Add lip color");
  for (const name of ["Add lip color", "Change eye color"]) {
    await expect(menu.filter({ hasText: name })).toBeInViewport({ ratio: 1 });
  }
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await expect(menu).toHaveCount(0);

  const [part, label] = await generated(
    "a part of the photo",
    fc.constantFrom(
      ["Linear gradient", "Linear 1"] as const,
      ["Radial gradient", "Radial 1"] as const,
      ["Brush", "Brush 1"] as const,
    ),
  );
  await addStep(page, part);
  await hasSteps(page, label);
  // It comes last, whatever is chosen.
  await step(page, "Global").click();
  await addStep(page, "Whiten teeth");
  await expect.poll(async () => (await added(page)).length).toBe(2);
  await expect(step(page, label)).toHaveAttribute("aria-pressed", "false");
  await changeStep(page, "Move earlier");
  await expect.poll(async () => (await added(page)).at(-1)).toBe(label);
});

test("a mouse that rests on a small picture shows it on the photo", async ({
  page,
}) => {
  const lit = await generated("a light", fc.integer({ min: 12, max: 24 }));
  await openFolder(page, [camera]);
  const raw = await settled(page, camera.name);
  // The photo can take a while to follow a slider.
  const changed = async (before: string) => {
    await expect.poll(() => picture(page, camera.name)).not.toBe(before);
    return settled(page, camera.name);
  };
  await press(page, "Exposure", "ArrowRight", lit);
  await expect(versions(page)).toHaveCount(2);
  const bright = await changed(raw);
  await addStep(page, "Whole photo");
  await expect(versions(page)).toHaveCount(3);
  await press(page, "Contrast", "ArrowRight", lit);
  await expect(versions(page)).toHaveCount(4);
  const edited = await changed(bright);
  const shows = (what: string) =>
    expect.poll(() => picture(page, camera.name)).toBe(what);

  await step(page, "Global").locator("[data-step-preview]").hover();
  await shows(bright);
  await step(page, "Photo without edits").locator("canvas").hover();
  await shows(raw);
  await versions(page).last().locator("canvas").hover();
  await shows(raw);
  await versions(page).nth(2).locator("canvas").hover();
  await shows(bright);
  // Looking changed nothing.
  await photo(page, camera.name).hover();
  await shows(edited);
  await hasSteps(page, "Whole photo 1");
  await expect(versions(page)).toHaveCount(4);
});

test("each version shows the photo as it was in it", async ({ page }) => {
  const lit = await generated("light", fc.integer({ min: 12, max: 24 }));
  await openFolder(page, [camera]);
  await press(page, "Exposure", "ArrowRight", lit);
  await expect(versions(page)).toHaveCount(2);
  await enter(page, "Crop");
  await button(page, "Turn right").click();
  await expect(versions(page)).toHaveCount(3);
  const seen = async () => {
    const [turned, light, original] = await Promise.all(
      [0, 1, 2].map((at) => picturesIn(versions(page).nth(at))),
    );
    return [turned?.[0], light?.[0], original?.[0]] as const;
  };
  await expect
    .poll(async () => (await seen()).map((one) => one?.isWide))
    .toEqual([true, false, false]);
  const isLighter = async () => {
    const [, light, original] = await seen();
    return light!.light > original!.light + 5;
  };
  await expect.poll(isLighter).toBe(true);

  // The picture is part of what is pressed, and stays as it was.
  await versions(page).last().locator("canvas").click();
  await hasSteps(page);
  await expect(versions(page).last()).toHaveAttribute("aria-current", "true");
  await expect.poll(isLighter).toBe(true);
});

test.describe("on a phone", () => {
  test.use({
    viewport: { width: 390, height: 700 },
    hasTouch: true,
    isMobile: true,
  });

  test("a step is given another name from the menu", async ({ page }) => {
    const name = await generated("a name on a phone", names);
    await openFolder(page, [camera]);
    const tabs = page.getByRole("navigation", { name: "Workspaces" });
    await tabs.getByRole("button", { name: "Color" }).tap();
    await addStep(page, "Whole photo");
    await press(page, "Exposure", "ArrowRight", 4);
    await changeStep(page, "Rename");
    await expect(nameField(page)).toBeFocused();
    // Smaller, the phone would zoom in on it.
    await expect(nameField(page)).toHaveCSS("font-size", "16px");
    await nameField(page).fill(name);
    await page.keyboard.press("Enter");
    await hasSteps(page, name);
    await expect(graph(page).locator("canvas")).toHaveCount(3);
  });

  test("a finger on the first node shows the photo without its crop", async ({
    page,
  }) => {
    await openFolder(page, [camera]);
    const tabs = page.getByRole("navigation", { name: "Workspaces" });
    await tabs.getByRole("button", { name: "Crop" }).tap();
    // Its place is wide on a phone, so this asks for the picture in it.
    const isTall = () =>
      photo(page, camera.name).evaluate(
        (canvas) =>
          canvas instanceof HTMLCanvasElement && canvas.height > canvas.width,
      );
    await expect.poll(isTall).toBe(true);
    await button(page, "Turn right").tap();
    await expect.poll(isTall).toBe(false);
    await step(page, "Photo without edits").tap();
    await expect.poll(isTall).toBe(true);
    await expect(button(page, "Show edits")).toBeInViewport({ ratio: 1 });
    await button(page, "Show edits").tap();
    await expect.poll(isTall).toBe(false);
  });

  test("all retouches of people are seen at once", async ({ page }) => {
    await openFolder(page, [camera], "effects");
    await button(page, "Add step").click();
    await openRetouches(page, "Add skin retouch");
    for (const name of ["Add skin retouch", "Change the shape of bodies"]) {
      await expect(
        page.getByRole("menuitem", { name, exact: true }),
      ).toBeInViewport({ ratio: 1 });
    }
  });

  test("the photo is shown up to a step, and with all of them again", async ({
    page,
  }) => {
    const lit = await generated("a light", fc.integer({ min: 12, max: 24 }));
    await openFolder(page, [camera]);
    const changed = async (before: string) => {
      await expect.poll(() => picture(page, camera.name)).not.toBe(before);
      return settled(page, camera.name);
    };
    const raw = await settled(page, camera.name);
    const tabs = page.getByRole("navigation", { name: "Workspaces" });
    await tabs.getByRole("button", { name: "Color" }).tap();
    await press(page, "Exposure", "ArrowRight", lit);
    const bright = await changed(raw);
    await addStep(page, "Whole photo");
    await press(page, "Contrast", "ArrowRight", lit);
    const edited = await changed(bright);

    await step(page, "Global").tap();
    await changeStep(page, "See the photo up to here");
    await expect(page.getByText("Photo up to Global")).toBeVisible();
    await expect.poll(() => picture(page, camera.name)).toBe(bright);
    await button(page, "Show edits").tap();
    await expect.poll(() => picture(page, camera.name)).toBe(edited);
    await button(page, "Hide Global").tap();
    await expect.poll(() => picture(page, camera.name)).not.toBe(edited);
    await hasSteps(page, "Whole photo 1");
  });

  test("the crop is seen among the steps as it is made", async ({ page }) => {
    const cut = await generated("a cut", fc.integer({ min: 2, max: 9 }));
    await openFolder(page, [camera]);
    const tabs = page.getByRole("navigation", { name: "Workspaces" });
    await tabs.getByRole("button", { name: "Crop" }).tap();
    await press(page, "Straighten", "ArrowRight", cut);
    await hasSteps(page, "Crop");
    await expect(step(page, "Crop")).toBeInViewport({ ratio: 1 });
    // The tools below it still have room.
    await expect(slider(page, "Straighten")).toBeInViewport();
  });
});

test("the steps stay in sight, however far they are moved", async ({
  page,
}) => {
  const other = fixture("_DSC0455.JPG");
  await openFolder(page, [camera, other]);
  const more = await generated("steps", fc.integer({ min: 1, max: 5 }));
  for (let i = 0; i < more; i++) await addStep(page, "Radial gradient");
  const panel = page
    .getByRole("region", { name: "Steps" })
    .filter({ has: graph(page) })
    .last();
  const boxOf = async (place: Locator) => (await place.boundingBox())!;
  const middle = async (place: Locator) => {
    const { x, width } = await boxOf(place);
    return x + width / 2;
  };
  /** How far a place is from the middle of the panel. */
  const aside = async (place: Locator) =>
    Math.abs((await middle(place)) - (await middle(panel)));
  const swipe = async (x: number, y: number) => {
    const { y: top, height } = await boxOf(panel);
    await page.mouse.move(await middle(panel), top + height / 2);
    await page.mouse.wheel(x, y);
  };
  const [first, next] = [
    step(page, "Photo without edits"),
    button(page, "Add step"),
  ];
  const far = await generated("a swipe", fc.integer({ min: 3000, max: 9000 }));
  await swipe(far, far);
  await expect.poll(() => aside(next)).toBeLessThan(2);
  await expect(next).toBeInViewport({ ratio: 1 });
  await swipe(-far, -far);
  // Its button leaves room for the eye.
  await expect.poll(() => aside(first)).toBeLessThan(40);
  await expect(first).toBeInViewport({ ratio: 1 });

  // In a smaller window it is no other.
  await page.setViewportSize({ width: 1000, height: 700 });
  await expect(first).toBeInViewport({ ratio: 1 });

  // Another photo does not start where this one was left.
  const { width } = await boxOf(panel);
  await page.keyboard.press("ArrowRight");
  await expect(step(page, "Radial 1")).toHaveCount(0);
  const [start, end] = [await boxOf(first), await boxOf(next)];
  if (end.x + end.width - start.x < width) {
    await expect(first).toBeInViewport({ ratio: 1 });
    await expect(next).toBeInViewport({ ratio: 1 });
  } else await expect(step(page, "Global")).toBeInViewport({ ratio: 1 });
});
