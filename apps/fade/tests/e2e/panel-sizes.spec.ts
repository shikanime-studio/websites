import type { Locator, Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import * as fc from "fast-check";
import { fixture, openFolder } from "../testings/folder";

/** Every panel fits in the space that it is given, however people drag it. */

const { bytes } = fixture("_DSC0385.JPG");
const files = ["a.JPG", "b.JPG", "c.JPG"].map((name) => ({ name, bytes }));

/** The panels of each place, by their ids. */
const Panels = {
  Edit: [
    ...["versions", "steps", "photos", "tools"],
    ...["histogram", "waveform", "parade", "vectorscope"],
    ...["frame", "color", "effects"],
  ],
  Export: ["export", "exportTo", "watermark", "versions"],
  Library: ["project", "sort", "copy", "filter"],
};
const cases = fc.oneof(
  ...(["Edit", "Export", "Library"] as const).map((place) =>
    fc.record({
      place: fc.constant(place),
      id: fc.constantFrom(...Panels[place]),
    }),
  ),
);

/** One panel beside the preview, or under it, and the others folded. */
const gridWith = (id: string, axis: "row" | "column", size: number) => {
  const space = (panels: readonly string[], isFolded: boolean) => ({
    ...{ _tag: "space", panels, isFolded },
  });
  return {
    ...{ _tag: "line", axis },
    parts: [
      space(["preview"], false),
      { ...space([id], false), size },
      space(
        [
          ...[...Panels.Edit, ...Panels.Library],
          ...["exportTo", "watermark"],
        ].filter((one) => one !== id),
        true,
      ),
    ],
  };
};

/** Start again with a grid, as if someone had dragged it so before. */
async function arrange(page: Page, grid: object) {
  await page.evaluate((stored) => {
    const settings = {
      grids: { edit: stored, export: stored, library: stored },
    };
    localStorage.setItem("fade-settings", JSON.stringify(settings));
  }, grid);
  await page.reload();
}

/** What sticks out at a side of a panel, but for what scrolls in there. */
const outside = (panel: Locator) =>
  panel.evaluate((element) => {
    const { left, right } = element.getBoundingClientRect();
    const body = element.lastElementChild;
    const scrolls = (one: Element | null): boolean =>
      one !== null &&
      one !== body &&
      (getComputedStyle(one).overflowX === "auto" ||
        scrolls(one.parentElement));
    return Array.from(body?.querySelectorAll("button, input, canvas") ?? [])
      .filter((one) => {
        const box = one.getBoundingClientRect();
        const isOut = box.right > right + 1 || box.left < left - 1;
        return box.width > 0 && isOut && !scrolls(one.parentElement);
      })
      .map((one) => one.getAttribute("aria-label") ?? one.textContent);
  });

test.beforeEach(async ({ page }) => {
  await openFolder(page, files);
});

test("whatever the size of a panel, all of it is in there", async ({
  page,
}) => {
  await fc.assert(
    fc.asyncProperty(
      cases,
      fc.constantFrom("row" as const, "column" as const),
      fc.integer({ min: 180, max: 600 }),
      async ({ place, id }, axis, size) => {
        await arrange(page, gridWith(id, axis, size));
        await page.getByRole("link", { name: place, exact: true }).click();
        const panel = page.locator(`[data-panel="${id}"]`);
        await expect(panel.locator("button").nth(1)).toBeVisible();
        // Its tools come a moment later.
        await expect(
          panel.getByRole("status", { name: /Loading/ }),
        ).toHaveCount(0);
        await expect.poll(() => outside(panel)).toEqual([]);
      },
    ),
    { numRuns: 15 },
  );
});

test("the vectorscope is a whole circle in any panel", async ({ page }) => {
  await fc.assert(
    fc.asyncProperty(
      fc.constantFrom("row" as const, "column" as const),
      fc.integer({ min: 180, max: 600 }),
      async (axis, size) => {
        await arrange(page, gridWith("vectorscope", axis, size));
        const panel = page.locator('[data-panel="vectorscope"]');
        const circle = panel.getByRole("img", { name: "Vectorscope" });
        await expect(circle).toBeInViewport({ ratio: 0.99 });
        const { width, height } = (await circle.boundingBox())!;
        expect(width).toBeCloseTo(height, 0);
      },
    ),
    { numRuns: 5 },
  );
});

test("the tools of a wide panel go on in columns", async ({ page }) => {
  await arrange(page, gridWith("color", "column", 300));
  const top = async (label: string) =>
    (await page
      .getByRole("slider", { name: label, exact: true })
      .boundingBox())!;
  const [first, other] = [await top("Exposure"), await top("Red from red")];
  expect(other.x).toBeGreaterThan(first.x + first.width);
  // A step isn't named again where it is changed: the graph says which it is.
  await arrange(page, gridWith("tools", "row", 300));
  await expect(
    page.getByRole("button", { name: "Step", exact: true }),
  ).toBeVisible();
  await expect(page.getByText(/Step:/)).toHaveCount(0);
});
