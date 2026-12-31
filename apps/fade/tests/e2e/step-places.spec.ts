import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import * as fc from "fast-check";
import {
  addStep,
  changeStep,
  choose,
  fixture,
  openFolder,
  press,
  slider,
} from "./folder";

/** Steps that change where they work, and where they are in the graph. */

const camera = fixture("_DSC0385.JPG");

const graph = (page: Page) => page.getByRole("list", { name: "Graph" });
const step = (page: Page, name: string) =>
  graph(page).getByRole("button", { name, exact: true });
const item = (page: Page, name: string) =>
  page.getByRole("menuitem", { name, exact: true });
const area = (page: Page) =>
  page.getByRole("combobox", { name: "Applies to", exact: true });
const center = (page: Page) => page.locator('[data-part="center"]');

/** The steps from the left, without the photo and the global one. */
const hasSteps = (page: Page, ...wanted: readonly string[]) =>
  expect
    .poll(() =>
      graph(page)
        .locator("[aria-pressed]")
        .evaluateAll((nodes) =>
          nodes
            .map((node) => ({
              name: node.getAttribute("aria-label"),
              x: node.getBoundingClientRect().x,
            }))
            .sort((a, b) => a.x - b.x)
            .map(({ name }) => name)
            .slice(2),
        ),
    )
    .toEqual(wanted);

/** The plus on the wire after this step. */
const insertAfter = (page: Page, index: number) =>
  page.locator("[data-graph-insert]").nth(index).getByRole("button");

test("a step goes from a radial to the whole photo and to people, and keeps the rest", async ({
  page,
}) => {
  await openFolder(page, [camera]);
  const times = await generated("exposure", fc.integer({ min: 2, max: 9 }));
  await addStep(page, "Radial gradient");
  await press(page, "Exposure", "ArrowRight", times);
  const value = `${await slider(page, "Exposure").getAttribute("aria-valuenow")}`;
  const isKept = () =>
    expect(slider(page, "Exposure")).toHaveAttribute("aria-valuenow", value);
  await expect(center(page)).toBeVisible();

  await choose(page, "Applies to", "Whole photo");
  await hasSteps(page, "Whole photo 1");
  await expect(center(page)).toHaveCount(0);
  await isKept();

  await choose(page, "Applies to", "People");
  await hasSteps(page, "People 1");
  await expect(page.getByRole("combobox", { name: "Who" })).toBeVisible();
  await isKept();

  // The menu of the step has it too, and a name of one's own stays.
  await changeStep(page, "Rename");
  await page.getByRole("textbox", { name: "Step name" }).fill("My light");
  await page.keyboard.press("Enter");
  await step(page, "My light").click({ button: "right" });
  await item(page, "Applies to").click();
  await item(page, "Linear gradient").click();
  await hasSteps(page, "My light");
  await expect(area(page)).toContainText("Linear gradient");
  await isKept();
});

test("what the first step does can be for a part of the photo", async ({
  page,
}) => {
  await openFolder(page, [camera]);
  await press(page, "Exposure", "ArrowRight", 4);
  await choose(page, "Applies to", "Radial gradient");
  await hasSteps(page, "Radial 1");
  await expect(center(page)).toBeVisible();
  await expect(slider(page, "Exposure")).toHaveAttribute(
    "aria-valuenow",
    "0.2",
  );
  await step(page, "Global").click();
  await expect(slider(page, "Exposure")).toHaveAttribute("aria-valuenow", "0");
});

test("a step and a split are put in between two others", async ({ page }) => {
  await openFolder(page, [camera]);
  await addStep(page, "Radial gradient");
  await addStep(page, "Whole photo");
  await hasSteps(page, "Radial 1", "Whole photo 1");

  await step(page, "Global").hover();
  await insertAfter(page, 1).click();
  await item(page, "Linear gradient").click();
  await hasSteps(page, "Radial 1", "Linear 1", "Whole photo 1");

  await step(page, "Global").hover();
  await insertAfter(page, 0).click();
  await item(page, "Split").click();
  await expect(
    graph(page).getByRole("button", { name: "Empty branch: Add step" }),
  ).toHaveCount(2);
  await expect(step(page, "Split 1: Add")).toBeVisible();
});

test("a double click on the graph goes to its last step", async ({ page }) => {
  await openFolder(page, [camera]);
  const more = await generated("steps", fc.integer({ min: 6, max: 9 }));
  for (let i = 0; i < more; i++) await addStep(page, "Whole photo");
  const last = step(page, `Whole photo ${more}`);
  const view = page
    .getByRole("region", { name: "Steps" })
    .filter({ has: graph(page) })
    .last();
  const box = (await view.boundingBox())!;
  const middle = box.x + box.width / 2;
  // Under the steps, where the panel has nothing.
  const y = box.y + box.height - 8;
  await page.mouse.move(middle, y);
  await page.mouse.wheel(-3000, 0);
  await expect(last).not.toBeInViewport();
  await page.mouse.dblclick(middle, y);
  await expect
    .poll(async () => {
      const place = await last.boundingBox();
      return place && Math.abs(place.x + place.width / 2 - middle);
    })
    .toBeLessThan(40);
  await expect(last).toBeInViewport({ ratio: 1 });
});

test.describe("on a phone", () => {
  test.use({
    viewport: { width: 390, height: 700 },
    hasTouch: true,
    isMobile: true,
  });

  test("the menu of a step adds one after it, and changes where it works", async ({
    page,
  }) => {
    await openFolder(page, [camera]);
    await page
      .getByRole("navigation", { name: "Workspaces" })
      .getByRole("button", { name: "Color" })
      .tap();
    await addStep(page, "Whole photo");
    await step(page, "Global").tap();
    await changeStep(page, "Add after this");
    await item(page, "Radial gradient").tap();
    await hasSteps(page, "Radial 1", "Whole photo 1");
    await expect(center(page)).toBeVisible();
    await changeStep(page, "Applies to");
    await item(page, "Brush").tap();
    await hasSteps(page, "Brush 1", "Whole photo 1");
    await expect(center(page)).toHaveCount(0);
  });
});
