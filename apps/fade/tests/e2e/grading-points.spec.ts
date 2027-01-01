import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { grayRamp } from "../testings/chart";
import { button } from "../testings/controls";
import {
  colorsAt,
  enter,
  fixture,
  openFolder,
  openOnPhone,
  photo,
  picture,
  slider,
  toolButton,
  unfold,
  versions,
} from "../testings/folder";

/** The points of the tools for color, as someone's own. */

const nameOf = (page: Page, name: string) =>
  page.getByRole("button", { name: `Change ${name}`, exact: true });

const field = (page: Page) =>
  page.getByRole("textbox", { name: "Name of the point" });

const plotOf = (page: Page, name: string) =>
  page.getByRole("group", { name, exact: true });

/** The buttons under a plot. */
const inBar = (page: Page, curve: string, name: string) =>
  page
    .getByRole("group", { name: `Points: ${curve}`, exact: true })
    .getByRole("button", { name, exact: true });

test("a point of a curve is called and put as someone likes", async ({
  page,
}) => {
  await openFolder(page, [grayRamp]);
  await enter(page, "Color");
  const plain = await picture(page, grayRamp.name);
  const blacks = plotOf(page, "Lum vs Sat").getByRole("slider").first();

  await nameOf(page, "Blacks saturation").dblclick();
  await field(page).fill("Deep ink");
  await field(page).press("Enter");
  await expect(slider(page, "Deep ink")).toBeVisible();
  await expect(slider(page, "Blacks saturation")).toHaveCount(0);

  await blacks.press("Shift+ArrowRight");
  await expect(blacks).toHaveAttribute("aria-valuetext", "At 0.10, 0.00");
  await slider(page, "Deep ink").press("ArrowRight");
  await expect(blacks).toHaveAttribute("aria-valuetext", "At 0.10, +0.01");

  // One more, with a slider of its own, and one fewer.
  await inBar(page, "Lum vs Sat", "Add a point").click();
  await expect(slider(page, "Point 1")).toBeVisible();
  await nameOf(page, "Whites saturation").click({ button: "right" });
  await page.getByRole("menuitem", { name: "Remove the point" }).click();
  await expect(slider(page, "Whites saturation")).toHaveCount(0);

  // All of it is there when the photo is opened again.
  await expect(versions(page).first()).not.toContainText("Original");
  await page.reload();
  await expect(photo(page, grayRamp.name)).toBeVisible();
  await enter(page, "Color");
  await expect(slider(page, "Deep ink")).toHaveAttribute(
    "aria-valuenow",
    "0.01",
  );
  await expect(slider(page, "Point 1")).toBeVisible();
  await expect(slider(page, "Whites saturation")).toHaveCount(0);
  await expect(blacks).toHaveAttribute("aria-valuetext", "At 0.10, +0.01");

  const restore = inBar(page, "Lum vs Sat", "Put all points back");
  await restore.click();
  await expect(restore).toBeDisabled();
  await expect(slider(page, "Point 1")).toHaveCount(0);
  await expect(slider(page, "Whites saturation")).toBeVisible();
  await expect.poll(() => picture(page, grayRamp.name)).toBe(plain);
});

test("a wheel is added for tones of one's own", async ({ page }) => {
  const { name } = grayRamp;
  await openFolder(page, [grayRamp]);
  await enter(page, "Color");
  const strip = plotOf(page, "Tones of the wheels");
  const wheel = (of: string) =>
    page.getByRole("img", { name: `${of} wheel`, exact: true });
  await expect(strip.getByRole("slider")).toHaveCount(3);
  await inBar(page, "Tones of the wheels", "Add a point").click();
  await expect(strip.getByRole("slider")).toHaveCount(4);
  await expect(wheel("Tone 1")).toBeVisible();
  const tone = strip.getByRole("slider", {
    name: "Tone of Tone 1",
    exact: true,
  });
  await expect(tone).toHaveAttribute("aria-valuetext", "Tone 1 at 0.25");

  await nameOf(page, "Tone 1").press("Enter");
  await field(page).fill("Dusk");
  await field(page).press("Enter");
  await expect(wheel("Dusk")).toBeVisible();

  // It colors the tones that it is at, and none far from them.
  await slider(page, "Dusk amount").press("End");
  const at = [
    [0.25, 0.5],
    [0.9, 0.5],
  ] as const;
  const spread = async (index: number) => {
    const color = (await colorsAt(page, name, at))[index]!;
    return Math.max(...color) - Math.min(...color);
  };
  await expect.poll(() => spread(0)).toBeGreaterThan(20);
  expect(await spread(1)).toBeLessThan(2);

  const dusk = strip.getByRole("slider", { name: "Tone of Dusk", exact: true });
  await dusk.press("Delete");
  await expect(wheel("Dusk")).toHaveCount(0);
  await expect(slider(page, "Dusk amount")).toHaveCount(0);
  await expect.poll(() => spread(0)).toBeLessThan(2);
});

test("the wheels for all tones have names of one's own", async ({ page }) => {
  await openFolder(page, [grayRamp]);
  await enter(page, "Color");
  await nameOf(page, "Lift").dblclick();
  await field(page).fill("Floor");
  await field(page).press("Enter");
  await expect(slider(page, "Floor amount")).toBeVisible();
  await expect(page.getByRole("radio", { name: "Floor" })).toBeVisible();
  // It is for all tones, so there is nothing to take away.
  await nameOf(page, "Floor").click({ button: "right" });
  await expect(page.getByRole("menuitem", { name: "Rename" })).toBeVisible();
  await expect(
    page.getByRole("menuitem", { name: "Remove the point" }),
  ).toHaveCount(0);
});

test.describe("with a finger", () => {
  test.use({
    viewport: { width: 320, height: 640 },
    hasTouch: true,
    isMobile: true,
  });

  test("a point is renamed and added on a narrow phone", async ({ page }) => {
    await openFolder(page, [fixture("_DSC0385.JPG")]);
    await openOnPhone(page, "Color");
    await expect(toolButton(page, "Color mixer")).toBeVisible();
    await unfold(page, "Color mixer");
    await unfold(page, "Saturation curves");
    await nameOf(page, "Blacks saturation").scrollIntoViewIfNeeded();
    const { x, y } = (await nameOf(page, "Blacks saturation").boundingBox())!;
    const client = await page.context().newCDPSession(page);
    await client.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [{ x: x + 20, y: y + 8 }],
    });
    await expect(page.getByRole("menu")).toBeVisible();
    await client.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
    await page.getByRole("menuitem", { name: "Rename" }).tap();
    await field(page).fill("Deep ink");
    await field(page).press("Enter");
    await expect(slider(page, "Deep ink")).toBeVisible();
    await button(page, "Add a point").first().tap();
    await expect(slider(page, "Point 1")).toBeVisible();
    const width = await page.evaluate(
      () => document.documentElement.scrollWidth,
    );
    expect(width).toBe(320);
  });
});
