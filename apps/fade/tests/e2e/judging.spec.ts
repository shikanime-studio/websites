import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import {
  enter,
  fixture,
  openFolder,
  openPhoto,
  photo,
  toAllPhotos,
  viewsKey,
} from "../testings/folder";

/** Choosing between photos in the Library, by putting them side by side. */

const names = ["a.JPG", "b.JPG", "c.JPG", "d.JPG", "e.JPG"] as const;
const shots = [
  ...["_DSC0385.JPG", "_DSC0455.JPG", "_DSC0466.JPG"],
  ...["_DSC0385.JPG", "_DSC0455.JPG"],
];
const files = names.map((name, at) => ({
  ...{ name, bytes: fixture(shots[at]!).bytes },
}));

const button = (page: Page, name: string | RegExp) =>
  page.getByRole("button", { name, exact: true });
/** A photo that is one of several side by side. */
const shown = (page: Page, name: string) => button(page, `Select ${name}`);
/** A star or a mark under one of them. */
const rate = (page: Page, name: string, what: string) =>
  page
    .getByRole("group", { name: `Rating of ${name}`, exact: true })
    .getByRole("button", { name: what, exact: true });

async function look(page: Page, way: string) {
  await page
    .getByRole("group", { name: "Filter and add" })
    .getByRole("button", { name: /^(?:View|Grid|One at|Head to|Several)/ })
    .click();
  await page.getByRole("menuitemradio", { name: way }).click();
}

/** How many photos there are of a mark, as the menu over them says. */
async function expectMarks(page: Page, picked: number, rejected: number) {
  const views = viewsKey(page);
  await views.click();
  for (const name of [`Picked ${picked}`, `Rejected ${rejected}`])
    await expect(
      page.getByRole("menuitemradio", { name, exact: true }),
    ).toBeVisible();
  // A menu that is still opening does not hear of it.
  await expect(async () => {
    await page.keyboard.press("Escape");
    await expect(page.getByRole("menuitemradio")).toHaveCount(0, {
      timeout: 1000,
    });
  }).toPass();
}

const windows = {
  "a computer": { viewport: { width: 1280, height: 800 }, hasTouch: false },
  "a phone": { viewport: { width: 390, height: 700 }, hasTouch: true },
};

for (const [name, use] of Object.entries(windows)) {
  test.describe(`on ${name}`, () => {
    test.use(use);
    test.beforeEach(async ({ page }) => {
      await openFolder(page, files);
      await toAllPhotos(page);
    });

    test("a marked photo gives its place to the next, and the other stays", async ({
      page,
    }) => {
      await look(page, "Head to head");
      const first = shown(page, "a.JPG");
      await expect(first.getByRole("img")).toBeVisible();
      const before = await first.boundingBox();
      await rate(page, "b.JPG", "Reject").click();
      // The one that stays does not move, and the next takes the other place.
      await expect(shown(page, "c.JPG")).toBeVisible();
      expect(await first.boundingBox()).toEqual(before);
      await expectMarks(page, 0, 1);

      // Stars change nothing else.
      await rate(page, "a.JPG", "4 stars").click();
      await expect(rate(page, "a.JPG", "4 stars")).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      await expect(rate(page, "c.JPG", "4 stars")).toHaveAttribute(
        "aria-pressed",
        "false",
      );

      await rate(page, "a.JPG", "Pick").click();
      await expect(shown(page, "d.JPG")).toBeVisible();
      await expect(first).toHaveCount(0);
      await expectMarks(page, 1, 1);

      // One step back, with the mark as it was.
      await button(page, "Take back").click();
      await expect(first).toBeVisible();
      await expectMarks(page, 0, 1);

      // A refresh goes on with what has no mark yet.
      await page.reload();
      await expect(first).toBeVisible();
      await expect(shown(page, "c.JPG")).toBeVisible();
      for (const name of ["c.JPG", "d.JPG", "e.JPG"])
        await rate(page, name, "Reject").click();
      await rate(page, "a.JPG", "Pick").click();
      await expect(page.getByText("No photos left to compare")).toBeVisible();
      await expectMarks(page, 1, 4);
      await button(page, "See the picked ones").click();
      await expect(shown(page, "a.JPG")).toBeVisible();
      await expect(shown(page, "c.JPG")).toHaveCount(0);
    });

    test("several go on once each is marked, or the rest is kept", async ({
      page,
    }) => {
      await look(page, "Several at once");
      await rate(page, "b.JPG", "Reject").click();
      await expect(rate(page, "b.JPG", "Reject")).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      await expect(shown(page, "b.JPG")).toBeVisible();
      await expectMarks(page, 0, 1);
      // A second press takes the mark away, and the photo stays.
      await rate(page, "b.JPG", "Reject").click();
      await expect(rate(page, "b.JPG", "Reject")).toHaveAttribute(
        "aria-pressed",
        "false",
      );
      await expect(shown(page, "b.JPG")).toBeVisible();
      await expectMarks(page, 0, 0);
      await rate(page, "b.JPG", "Reject").click();
      await expectMarks(page, 0, 1);
      await button(page, "Keep 3").click();
      await expect(shown(page, "e.JPG")).toBeVisible();
      await expectMarks(page, 3, 1);
      await button(page, "Take back").click();
      await expect(shown(page, "a.JPG")).toBeVisible();
      await expectMarks(page, 0, 1);
      for (const name of ["a.JPG", "c.JPG", "d.JPG"])
        await rate(page, name, "Pick").click();
      await expect(shown(page, "e.JPG")).toBeVisible();
      await expectMarks(page, 3, 1);
    });

    test("one large photo gives way to the next once it is marked", async ({
      page,
    }) => {
      await look(page, "One at a time");
      await expect(page.getByText("1 of 5")).toBeVisible();
      await button(page, "Pick").click();
      await expect(page.getByText("2 of 5")).toBeVisible();
      await button(page, "Reject").click();
      await expect(page.getByText("3 of 5")).toBeVisible();
      await expectMarks(page, 1, 1);
      await button(page, "Take back").click();
      await expect(page.getByText("2 of 5")).toBeVisible();
      await expectMarks(page, 1, 0);
    });

    test("photos side by side show the same spot up close", async ({
      page,
    }) => {
      await look(page, "Head to head");
      const pictures = page.getByRole("button", { name: /^Select / });
      await expect(pictures.getByRole("img")).toHaveCount(2);
      await button(page, "Look closer").click();
      const { x, y } = (await pictures.first().boundingBox())!;
      await page.mouse.move(x + 100, y + 100);
      await page.mouse.down();
      await page.mouse.move(x + 60, y + 60, { steps: 4 });
      await page.mouse.up();
      // To move them is not to choose one.
      await expect(shown(page, "a.JPG")).toBeVisible();
      await expect(shown(page, "b.JPG")).toBeVisible();
      await expectMarks(page, 0, 0);
      const spots = await pictures
        .getByRole("img")
        .evaluateAll((all) => all.map((one) => one.style.transformOrigin));
      expect(new Set(spots).size).toBe(1);
      expect(spots[0]).not.toBe("50% 50%");
    });
  });
}

test("the keys for stars and marks are for the photo that has them", async ({
  page,
}) => {
  await openFolder(page, files);
  await toAllPhotos(page);
  await look(page, "Head to head");
  const isAt = (name: string) =>
    expect(shown(page, name)).toHaveAttribute("aria-current", "true");
  await isAt("a.JPG");
  await page.keyboard.press("ArrowRight");
  await isAt("b.JPG");
  await page.keyboard.press("3");
  await expect(rate(page, "b.JPG", "3 stars")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.keyboard.press("x");
  await isAt("c.JPG");
  await expect(shown(page, "a.JPG")).toBeVisible();
  await shown(page, "a.JPG").click();
  await isAt("a.JPG");
  await page.keyboard.press("p");
  await isAt("d.JPG");
  await expectMarks(page, 1, 1);
});

test("a key marks the large photo and goes on, but not in Edit", async ({
  page,
}) => {
  await openFolder(page, files);
  await enter(page, "Library");
  await look(page, "One at a time");
  await expect(page.getByText("1 of 5")).toBeVisible();
  await page.keyboard.press("p");
  await expect(page.getByText("2 of 5")).toBeVisible();
  await page.keyboard.press("x");
  await expect(page.getByText("3 of 5")).toBeVisible();
  await expectMarks(page, 1, 1);
  await look(page, "Grid");
  await openPhoto(page);
  await expect(photo(page, "c.JPG")).toBeVisible();
  await page.keyboard.press("p");
  await expect(photo(page, "c.JPG")).toBeVisible();
});
