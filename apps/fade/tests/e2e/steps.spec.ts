import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import * as fc from "fast-check";
import {
  enter,
  fixture,
  openFolder,
  photo,
  press,
  settled,
  slider,
  versions,
} from "./folder";

/** Each edit as a step of the graph, with its name and its picture. */

const camera = fixture("_DSC0385.JPG");
const names = fc
  .stringMatching(/^[A-Z][a-z]{3,9}$/)
  .map((text) => `My ${text}`);

const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
const graph = (page: Page) => page.getByRole("list", { name: "Graph" });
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
        .slice(1),
    );
const hasSteps = (page: Page, ...wanted: readonly string[]) =>
  expect.poll(() => added(page)).toEqual(wanted);

/** The size of the small picture in each node, and how light it is. */
const previews = (page: Page) =>
  graph(page)
    .locator("[data-step-preview] canvas")
    .evaluateAll((canvases) =>
      canvases
        .filter((canvas) => canvas instanceof HTMLCanvasElement)
        .sort(
          (a, b) => a.getBoundingClientRect().x - b.getBoundingClientRect().x,
        )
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

test("each finished edit adds a step, and the same slider goes on in its own", async ({
  page,
}) => {
  await openFolder(page, [camera]);
  await hasSteps(page);
  // This is a drag of many movements.
  const box = (await slider(page, "Exposure").boundingBox())!;
  const middle = [box.x + box.width / 2, box.y + box.height / 2] as const;
  await page.mouse.move(...middle);
  await page.mouse.down();
  await page.mouse.move(middle[0] + 40, middle[1], { steps: 8 });
  await page.mouse.up();
  await hasSteps(page, "Exposure");
  await press(page, "Exposure", "ArrowRight", 3);
  await hasSteps(page, "Exposure");
  await expect(step(page, "Exposure")).toHaveAttribute("aria-pressed", "true");

  await press(page, "Contrast", "ArrowRight", 4);
  await hasSteps(page, "Exposure", "Contrast");
  await expect(slider(page, "Exposure")).toHaveAttribute("aria-valuenow", "0");

  // Back where it was, there is nothing left to be a step.
  await slider(page, "Contrast").focus();
  await press(page, "Contrast", "ArrowLeft", 4);
  await hasSteps(page, "Exposure");
  await expect(slider(page, "Exposure")).not.toHaveAttribute(
    "aria-valuenow",
    "0",
  );
});

test("the crop is a step of its own, wherever one is in the graph", async ({
  page,
}) => {
  await openFolder(page, [camera]);
  await press(page, "Exposure", "ArrowRight", 4);
  await enter(page, "Frame");
  await button(page, "Turn right").click();
  await hasSteps(page, "Exposure", "Crop");
  await expect(versions(page).first()).toContainText("Crop");
  const isTall = async () => {
    const { width, height } = (await photo(page, camera.name).boundingBox())!;
    return height > width;
  };
  await expect.poll(isTall).toBe(false);
  // It covers all of the photo, so it has no mask and no opacity.
  await expect(page.getByText("A photo has one of these.")).toBeVisible();
  await expect(slider(page, "Opacity")).toHaveCount(0);

  await step(page, "Hide Crop").click();
  await expect.poll(isTall).toBe(true);
  await step(page, "Show Crop").click();
  await expect.poll(isTall).toBe(false);

  // From another step, it is still the same crop that turns.
  await step(page, "Exposure").click();
  await button(page, "Turn right").click();
  await hasSteps(page, "Exposure", "Crop");
  await expect.poll(isTall).toBe(true);
  await step(page, "Crop").click();
  await button(page, "Remove Crop").click();
  await hasSteps(page, "Exposure");
});

test("a step is given another name by mouse and by keys", async ({ page }) => {
  const [first, second, third] = await generated(
    "names of a step",
    fc.uniqueArray(names, { minLength: 3, maxLength: 3 }),
  );
  await openFolder(page, [camera]);
  await press(page, "Exposure", "ArrowRight", 4);
  await expect(versions(page)).toHaveCount(2);

  await step(page, "Exposure").dblclick();
  await expect(nameField(page)).toBeFocused();
  await expect(nameField(page)).toHaveValue("Exposure");
  await nameField(page).fill(first!);
  await page.keyboard.press("Enter");
  await hasSteps(page, first!);
  // Its slider still goes on in it.
  await press(page, "Exposure", "ArrowRight", 1);
  await hasSteps(page, first!);

  await step(page, first!).press("F2");
  await nameField(page).fill(second!);
  await page.keyboard.press("Escape");
  await hasSteps(page, first!);
  await button(page, "Rename").click();
  await nameField(page).fill(third!);
  // Going elsewhere keeps what was typed.
  await slider(page, "Contrast").focus();
  await hasSteps(page, third!);

  // In a graph that is wider than its panel, it is the one that was clicked.
  for (const label of ["Contrast", "Highlights", "Shadows", "Whites"]) {
    await press(page, label, "ArrowRight", 2);
  }
  await step(page, "Contrast").dblclick();
  await expect(nameField(page)).toHaveValue("Contrast");
  await page.keyboard.press("Escape");
  await page.waitForTimeout(700);
  await page.reload();
  await hasSteps(
    ...([page, third!, "Contrast", "Highlights", "Shadows", "Whites"] as const),
  );
});

test("each step shows the photo with all before it", async ({ page }) => {
  await openFolder(page, [camera]);
  await press(page, "Exposure", "ArrowRight", 20);
  await enter(page, "Frame");
  await button(page, "Turn right").click();
  await enter(page, "Effects");
  await press(page, "Vignette", "Home");
  await hasSteps(page, "Exposure", "Crop", "Vignette");
  // The photo, the global step, and the three that were added.
  const seen = async () => {
    const list = await previews(page);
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
  await step(page, "Hide Exposure").click();
  await expect
    .poll(async () => {
      const [start, , lit, turned] = (await seen())!;
      return [lit!, turned!].every(
        ({ light }) => Math.abs(light - start!.light) < 4,
      );
    })
    .toBe(true);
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
    await press(page, "Exposure", "ArrowRight", 4);
    await button(page, "Change steps").tap();
    await page.getByRole("menuitem", { name: "Rename" }).tap();
    await expect(nameField(page)).toBeFocused();
    // Smaller, the phone would zoom in on it.
    await expect(nameField(page)).toHaveCSS("font-size", "16px");
    await nameField(page).fill(name);
    await page.keyboard.press("Enter");
    await hasSteps(page, name);
    await expect(graph(page).locator("canvas")).toHaveCount(3);
  });

  test("the crop is seen among the steps as it is made", async ({ page }) => {
    const cut = await generated("a cut", fc.integer({ min: 2, max: 9 }));
    await openFolder(page, [camera]);
    const tabs = page.getByRole("navigation", { name: "Workspaces" });
    await tabs.getByRole("button", { name: "Frame" }).tap();
    await press(page, "Crop left", "ArrowRight", cut);
    await hasSteps(page, "Crop");
    await expect(step(page, "Crop")).toBeInViewport({ ratio: 1 });
    // The tools below it still have room.
    await expect(slider(page, "Crop left")).toBeInViewport();
  });
});
