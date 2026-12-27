import type { Locator } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { enter, fixture, openFolder } from "./folder";

/** Telling the features apart at a glance, the same way everywhere. */

const { name, bytes } = fixture("_DSC0385.JPG");
const Effects = [
  "Noise reduction",
  "Presence",
  "Sharpening",
  "Vignette",
  "Grain",
  "Pixel sort",
];

/** Which icon it starts with, by the name that Lucide gives it. */
const iconOf = async (shown: Locator): Promise<string> => {
  const names = await shown.locator("svg.lucide").first().getAttribute("class");
  return /lucide-[a-z0-9-]+/.exec(names ?? "")![0];
};

test("each effect has its own icon, and the same in the search and on a phone", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await openFolder(page, [{ name, bytes }]);
  await enter(page, "Effects");

  const inPanel = await Promise.all(
    Effects.map((label) =>
      iconOf(page.getByRole("button", { name: label, exact: true })),
    ),
  );
  expect(new Set(inPanel).size).toBe(Effects.length);

  await page.keyboard.press("Control+k");
  const inSearch = await Promise.all(
    Effects.map((label) =>
      iconOf(page.getByRole("option", { name: `${label} Effects` })),
    ),
  );
  expect(inSearch).toEqual(inPanel);
  await page.keyboard.press("Escape");

  const workspace = await iconOf(
    page.getByRole("banner").getByRole("link", { name: "Effects" }),
  );
  await page.setViewportSize({ width: 390, height: 700 });
  const onPhone = await Promise.all(
    Effects.map((label) => iconOf(page.getByRole("tab", { name: label }))),
  );
  expect(onPhone).toEqual(inPanel);
  expect(
    await iconOf(
      page
        .getByRole("navigation", { name: "Workspaces" })
        .getByRole("button", { name: "Effects" }),
    ),
  ).toBe(workspace);
});

test("the workspaces fit in a window that is too narrow for their names", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await openFolder(page, [{ name, bytes }]);
  for (const width of [768, 1024, 1240]) {
    await page.setViewportSize({ width, height: 700 });
    await enter(page, "Color");
    await enter(page, "Effects");
    const scrollWidth = await page
      .getByRole("banner")
      .evaluate((header) => header.scrollWidth);
    expect(scrollWidth).toBeLessThanOrEqual(width);
  }
});
