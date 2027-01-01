import type { Locator, Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import * as fc from "fast-check";
import { button } from "../testings/controls";
import {
  fixture,
  groupTab,
  groupTools,
  openFolder,
  search,
  slider,
  toolButton,
} from "../testings/folder";

/** Tools in groups of one's own, and out on their own. */

const { name, bytes } = fixture("_DSC0385.JPG");
const Color = ["Light", "Curve", "Color mixer", "Color wheels"];
const Effects = ["Vignette and grain", "Detail", "Backdrop", "Relight"];

const panel = (page: Page, label: string) =>
  page.getByRole("region", { name: label, exact: true }).first();

/** The tools of a group from top to bottom, as they are called. */
const toolsOf = (page: Page, group: string) =>
  groupTools(page, group)
    .locator("[data-tool]")
    .evaluateAll((tools) =>
      tools.map((tool) => tool.querySelector(".studio-label")?.textContent),
    );

/** Drag a tool by its name to a point of something, and let go. */
async function dragTool(
  page: Page,
  tool: string,
  target: Locator,
  at: (box: { width: number; height: number }) => { x: number; y: number },
) {
  await toolButton(page, tool).scrollIntoViewIfNeeded();
  const from = (await toolButton(page, tool).boundingBox())!;
  const to = (await target.boundingBox())!;
  const point = at(to);
  await page.mouse.move(from.x + 40, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x + point.x, to.y + point.y, { steps: 5 });
  await page.mouse.up();
}
const middle = ({ width, height }: { width: number; height: number }) => ({
  x: width / 2,
  y: height / 2,
});

const dialog = (page: Page) => page.getByRole("dialog");
const tick = (page: Page, tool: string) =>
  dialog(page).getByRole("checkbox", { name: tool, exact: true });

// All tools of a group are in sight, to be dragged to.
test.use({ viewport: { width: 1280, height: 1100 } });

test.beforeEach(async ({ page }) => {
  await openFolder(page, [{ name, bytes }]);
});

test("a group has a name and tools of one's choice, until it is deleted", async ({
  page,
}) => {
  const { title, renamed, chosen } = await generated(
    "a group of tools",
    fc.record({
      title: fc.constantFrom("Portraits", "Figures at night", "肌"),
      renamed: fc.constantFrom("Skin first", "Événements"),
      chosen: fc.shuffledSubarray([...Color, ...Effects], {
        minLength: 2,
        maxLength: 4,
      }),
    }),
  );
  await search(page, "New group of tools");
  await expect(button(page, "Save group")).toBeDisabled();
  await dialog(page).getByRole("textbox").fill(title);
  for (const tool of chosen) await tick(page, tool).click();
  await button(page, "Save group").click();
  await expect(groupTab(page, title)).toHaveAttribute("aria-selected", "true");
  expect(await toolsOf(page, title)).toEqual(chosen);

  // A tool is in one group only.
  for (const group of ["Color", "Effects"]) {
    await groupTab(page, group).click();
    const there = await toolsOf(page, group);
    for (const tool of chosen) expect(there).not.toContain(tool);
  }

  await openFolder(page, [{ name, bytes }]);
  await groupTab(page, title).click();
  expect(await toolsOf(page, title)).toEqual(chosen);
  await button(page, "Change this group").click();
  await dialog(page).getByRole("textbox").fill(renamed);
  await tick(page, chosen[0]!).click();
  await button(page, "Save group").click();
  await expect(groupTab(page, title)).toHaveCount(0);
  expect(await toolsOf(page, renamed)).toEqual(chosen.slice(1));

  await button(page, "Change this group").click();
  await button(page, "Delete group").click();
  await expect(groupTab(page, renamed)).toHaveCount(0);
  await groupTab(page, "Color").click();
  const color = await toolsOf(page, "Color");
  await groupTab(page, "Effects").click();
  const all = [...color, ...(await toolsOf(page, "Effects"))];
  expect(all).toEqual(expect.arrayContaining(chosen));
});

test("a tool is dragged between others, and into another group", async ({
  page,
}) => {
  await groupTab(page, "Effects").click();
  const [moved, before] = await generated(
    "a tool and the one it goes before",
    fc.shuffledSubarray(Effects, {
      minLength: 2,
      maxLength: 2,
    }),
  );
  const others = (await toolsOf(page, "Effects")).filter((it) => it !== moved);
  const at = others.indexOf(before!);
  await dragTool(page, moved!, toolButton(page, before!), ({ width }) => ({
    ...{ x: width / 2, y: 2 },
  }));
  await expect
    .poll(() => toolsOf(page, "Effects"))
    .toEqual([...others.slice(0, at), moved, ...others.slice(at)]);

  await dragTool(page, moved!, groupTab(page, "Color"), middle);
  await expect.poll(() => toolsOf(page, "Effects")).toEqual(others);
  // Crop is for the whole photo, and takes no other tools.
  await dragTool(page, before!, groupTab(page, "Crop"), middle);
  await expect.poll(() => toolsOf(page, "Effects")).toEqual(others);

  await openFolder(page, [{ name, bytes }]);
  await groupTab(page, "Color").click();
  expect((await toolsOf(page, "Color")).at(-1)).toBe(moved);
});

test("a tool dragged out is a panel of its own, and goes back", async ({
  page,
}) => {
  await groupTab(page, "Effects").click();
  await dragTool(
    page,
    "Detail",
    page.locator("[data-panel-area]"),
    ({ height }) => ({
      ...{ x: 5, y: height - 150 },
    }),
  );
  const detail = panel(page, "Detail");
  await expect(detail).toBeVisible();
  await expect.poll(async () => (await detail.boundingBox())!.x).toBe(0);
  // It is open at once, whatever it was in the list.
  await expect(detail.getByRole("slider").first()).toBeVisible();
  expect(await toolsOf(page, "Effects")).not.toContain("Detail");

  // The keyboard does the same through the search, and finds it there.
  await search(page, "Open Relight as a panel");
  await expect(
    panel(page, "Relight").getByRole("slider").first(),
  ).toBeVisible();
  await openFolder(page, [{ name, bytes }]);
  await expect(detail).toBeVisible();

  await detail.getByRole("button", { name: "Put back in Effects" }).click();
  await expect(detail).toHaveCount(0);
  await groupTab(page, "Effects").click();
  expect(await toolsOf(page, "Effects")).toContain("Detail");
});

test("a tool let go on the plus starts a group, and Escape leaves all as it was", async ({
  page,
}) => {
  const tools = await toolsOf(page, "Color");
  const from = (await toolButton(page, "Light").boundingBox())!;
  const plus = page.locator("[data-group-tab=new]");
  await expect(plus).toHaveCount(0);
  await page.mouse.move(from.x + 40, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(from.x + 40, from.y - 20, { steps: 3 });
  const to = (await plus.boundingBox())!;
  await page.mouse.move(to.x + to.width / 2, to.y + 10, { steps: 5 });
  await page.mouse.up();
  await expect(tick(page, "Light")).toBeChecked();
  await page.keyboard.press("Escape");
  await expect(dialog(page)).toHaveCount(0);
  expect(await toolsOf(page, "Color")).toEqual(tools);

  // A drag that is given up moves nothing, and does not fold the tool.
  const box = (await toolButton(page, "Light").boundingBox())!;
  await page.mouse.move(box.x + 40, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(200, 300, { steps: 5 });
  await page.keyboard.press("Escape");
  await page.mouse.up();
  await expect(slider(page, "Exposure")).toBeVisible();
  expect(await toolsOf(page, "Color")).toEqual(tools);
});
