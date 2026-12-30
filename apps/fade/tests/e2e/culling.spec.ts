import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import * as fc from "fast-check";
import {
  enter,
  fixture,
  openDetails,
  openFolder,
  pageTab,
  photo,
  press,
  tick,
  withChosen,
} from "./folder";

/** Rating photos, and showing and choosing them by that. */

const names = ["_DSC0385.JPG", "_DSC0455.JPG", "_DSC0466.JPG"] as const;

const button = (page: Page, name: string | RegExp) =>
  page.getByRole("button", { name, exact: true });
const thumbnail = (page: Page, name: string) => button(page, `Select ${name}`);
const listed = (page: Page) =>
  page.getByRole("group", { name: "All photos" }).getByRole("button");
const bar = (page: Page) => page.getByRole("group", { name: "Filter and add" });
/** All photos, or only some of them, with how many there are. */
const view = (page: Page, name: string) =>
  bar(page).getByRole("button", { name: new RegExp(`^${name}\\s*\\d+$`) });
const chosen = (page: Page) =>
  page.getByRole("group", { name: "Chosen photos" });

/** The filter, which stays open for as long as `ask` needs it. */
async function filter(
  page: Page,
  ask: (dialog: ReturnType<Page["getByRole"]>) => Promise<void>,
) {
  await bar(page)
    .getByRole("button", { name: /^Filter/ })
    .click();
  const dialog = page.getByRole("dialog", { name: "Filter" });
  await ask(dialog);
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
}

const order = async (page: Page, name: string) => {
  await bar(page).getByRole("button", { name: "Order" }).click();
  await page.getByRole("menuitemradio", { name }).click();
};

test.describe("with keys", () => {
  test("a shoot is rated with one key for each photo, and kept", async ({
    page,
  }) => {
    const stars = await generated(
      "stars",
      fc.shuffledSubarray([1, 2, 3, 4, 5], { minLength: 3, maxLength: 3 }),
    );
    await openFolder(page, names.map(fixture));
    await enter(page, "Library");
    for (const [index, name] of names.entries()) {
      if (index > 0) await page.keyboard.press("ArrowRight");
      await page.keyboard.press(`${stars[index]}`);
      await expect(thumbnail(page, name)).toHaveAccessibleDescription(
        stars[index] === 1 ? "1 star" : `${stars[index]} stars`,
      );
    }
    const byStars = [...names].sort(
      (a, b) => stars[names.indexOf(b)]! - stars[names.indexOf(a)]!,
    );
    const inOrder = byStars.map((name) => `Select ${name}`);
    await order(page, "Most stars");
    const labels = () =>
      listed(page).evaluateAll((all) => all.map((one) => one.ariaLabel));
    await expect.poll(labels).toEqual(inOrder);

    // Both are there on the next visit.
    await page.reload();
    await expect.poll(labels).toEqual(inOrder);

    const least = [...stars].sort((a, b) => a - b)[1]!;
    await filter(page, (dialog) =>
      dialog.getByRole("button", { name: `At least ${least} stars` }).click(),
    );
    await expect.poll(labels).toEqual(inOrder.slice(0, 2));
    await expect(bar(page)).toContainText("2 of 3");
    await expect(button(page, "Filter (1)")).toBeVisible();
  });

  test("photos leave the filter as they are marked, until none is left", async ({
    page,
  }) => {
    await openFolder(page, names.map(fixture));
    await enter(page, "Library");
    await filter(page, (dialog) =>
      dialog.getByRole("button", { name: "Not marked" }).click(),
    );
    for (const [index, key] of ["p", "x", "p"].entries()) {
      await expect(thumbnail(page, names[index]!)).toHaveAttribute(
        "aria-current",
        "true",
      );
      await page.keyboard.press(key);
      await expect(thumbnail(page, names[index]!)).toHaveCount(0);
    }
    await expect(page.getByText("No photo fits the filter")).toBeVisible();
    await button(page, "Show all photos").click();
    await expect(listed(page)).toHaveCount(3);

    await view(page, "Picked").click();
    await expect(listed(page)).toHaveCount(2);
    await tick(page, names[0]);
    await withChosen(page, "Choose all photos");
    await expect(chosen(page)).toContainText("2 photos chosen");
    await view(page, "All").click();
    await withChosen(page, "Choose the others instead");
    await expect(thumbnail(page, names[1])).toHaveAttribute(
      "aria-current",
      "true",
    );
    await expect(thumbnail(page, names[1])).toHaveAccessibleDescription(
      "Rejected",
    );
  });
});

test("photos are found by their name and by what was done to them", async ({
  page,
}) => {
  await openFolder(page, names.map(fixture));
  await press(page, "Exposure", "ArrowRight", 4);
  await enter(page, "Library");
  await expect(view(page, "Edited")).toContainText("1");
  await view(page, "Edited").click();
  await expect(listed(page)).toHaveCount(1);
  await expect(thumbnail(page, names[0])).toBeVisible();
  await view(page, "All").click();
  await filter(page, async (dialog) => {
    await dialog.getByRole("button", { name: "Not edited" }).click();
    await expect(listed(page)).toHaveCount(2);
    // What nobody looked for is offered, but greyed out.
    await expect(dialog.getByRole("button", { name: "Blurry" })).toBeDisabled();
    await dialog.getByRole("textbox", { name: "Name contains" }).fill("466");
    await expect(listed(page)).toHaveCount(1);
  });

  // The filter goes along to Edit, which says so.
  await enter(page, "Color");
  await expect(photo(page, names[2])).toBeVisible();
  await expect(thumbnail(page, names[0])).toHaveCount(0);
  // An edit does not take the photo away from who is editing it.
  await press(page, "Exposure", "ArrowRight", 4);
  await expect(photo(page, names[2])).toBeVisible();
  await button(page, "Show 2 photos that the filter hides").click();
  await expect(thumbnail(page, names[0])).toBeVisible();
});

/** Where the photos are, which nothing that opens may change. */
const places = (page: Page) =>
  listed(page).evaluateAll((all) =>
    all.map((one) => {
      const { x, y, width, height } = one.getBoundingClientRect();
      return [x, y, width, height];
    }),
  );

for (const viewport of [
  { width: 1280, height: 800 },
  { width: 390, height: 844 },
  { width: 360, height: 640 },
]) {
  test.describe(`at ${viewport.width} pixels`, () => {
    test.use({ viewport, hasTouch: viewport.width < 768 });

    test("no photo moves, whatever opens over them", async ({ page }) => {
      await openFolder(page, names.map(fixture));
      await page.getByRole("link", { name: "Library", exact: true }).click();
      await expect(listed(page)).toHaveCount(3);
      const before = await places(page);
      const stay = async () => {
        expect(await places(page)).toEqual(before);
        const { scrollWidth, clientWidth } = await page.evaluate(
          () => document.documentElement,
        );
        expect(scrollWidth).toBe(clientWidth);
      };
      const more = button(page, "More for the chosen photos");
      const Opens: Record<string, () => Promise<unknown>> = {
        tick: async () => {
          await tick(page, names[2]);
          await expect(more).toBeInViewport({ ratio: 1 });
        },
        filter: () => filter(page, stay),
        details: async () => {
          await openDetails(page);
          await stay();
          await button(page, "Close the details").click();
        },
        add: async () => {
          await button(page, "Add photos").click();
          const dialog = page.getByRole("dialog", { name: "Add photos" });
          await expect(dialog).toBeVisible();
          await stay();
          await page.keyboard.press("Escape");
          await expect(dialog).toBeHidden();
        },
      };
      const order = await generated(
        "what is opened, in turn",
        fc.shuffledSubarray(Object.keys(Opens), { minLength: 4 }),
      );
      for (const name of order) {
        await Opens[name]!();
        await stay();
      }
      await more.click();
      await expect(page.getByRole("menu")).toBeVisible();
      await stay();
    });
  });
}

test("details open when asked, and back closes them", async ({ page }) => {
  await openFolder(page, names.map(fixture));
  await enter(page, "Library");
  const tools = page.getByRole("group", { name: "Library tools" });
  await expect(tools).toHaveCount(0);
  await openDetails(page);
  await expect(tools).toBeVisible();
  // They are in the address, as all that opens.
  await page.reload();
  await expect(tools).toBeVisible();
  await page.goBack();
  await expect(tools).toHaveCount(0);
  await expect(listed(page)).toHaveCount(3);
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test("a tap gives stars and marks, and chooses by them", async ({ page }) => {
    await openFolder(page, names.map(fixture));
    await pageTab(page, "Library").tap();
    await tick(page, names[0]);
    await button(page, "4 stars").tap();
    await expect(thumbnail(page, names[0])).toHaveAccessibleDescription(
      "4 stars",
    );
    await tick(page, names[0]);
    await tick(page, names[1]);
    await button(page, "Reject").tap();
    await expect(thumbnail(page, names[1])).toHaveAccessibleDescription(
      "Rejected",
    );
    await button(page, "Unselect all").tap();
    await expect(chosen(page)).toHaveCount(0);
    await filter(page, (dialog) =>
      dialog.getByRole("button", { name: "Not marked" }).tap(),
    );
    await expect(listed(page)).toHaveCount(2);
    await tick(page, names[0]);
    await withChosen(page, "Choose all photos");
    await expect(chosen(page)).toContainText("2 photos chosen");
    // It goes to all of them, and so does the second press, which ends it.
    await button(page, "3 stars").tap();
    for (const name of [names[0], names[2]]) {
      await expect(thumbnail(page, name)).toHaveAccessibleDescription(
        "3 stars",
      );
    }
    await button(page, "3 stars").tap();
    await expect(thumbnail(page, names[0])).toHaveAccessibleDescription("");
    const { scrollWidth, clientWidth } = await page.evaluate(
      () => document.documentElement,
    );
    expect(scrollWidth).toBe(clientWidth);
  });
});
