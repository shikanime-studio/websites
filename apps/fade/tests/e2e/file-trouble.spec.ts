import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { buildArw } from "@shikanime-studio/images/testings/arw";
import { enter, fixture, openFolder, photo, select } from "../testings/folder";
import { anyTrouble, expectWarned } from "../testings/troubles";

/** Files that Fade or this browser can't open whole, and the sign on them. */

const camera = fixture("_DSC0455.JPG");
const [width, height] = [128, 96];
const whole = buildArw({
  ...{ width, height, storage: "uncompressed", jpegs: [camera.bytes] },
  data: new Uint16Array(width * height).fill(2000),
});
const bare = buildArw({
  ...{ width, height, storage: "uncompressed" },
  data: new Uint16Array(width * height).fill(2000),
});
const text = new TextEncoder().encode("Not a photo at all");

const files = [
  { name: "1-fine.JPG", bytes: camera.bytes },
  { name: "2-whole.ARW", bytes: whole },
  { name: "3-cut.ARW", bytes: whole.slice(0, -500) },
  { name: "4-broken.JPG", bytes: text },
  { name: "5-other.NEF", bytes: text },
  { name: "6-empty.ARW", bytes: bare.slice(0, -500) },
];
const told = [
  ["3-cut.ARW", "The sensor data of 3-cut.ARW is damaged."],
  ["4-broken.JPG", "4-broken.JPG can't be shown."],
  ["5-other.NEF", "photos of this camera yet: 5-other.NEF."],
  ["6-empty.ARW", "6-empty.ARW can't be shown."],
] as const;

const inList = (page: Page, name: string) =>
  page.getByRole("button", { name: `Select ${name}`, exact: true }).first();

for (const [device, viewport] of [
  ["computer", { width: 1280, height: 800 }],
  ["phone", { width: 390, height: 700 }],
] as const) {
  test.describe(`on a ${device}`, () => {
    test.use({ viewport, hasTouch: device === "phone" });

    test("files with a problem carry a sign that says why", async ({
      page,
    }) => {
      await openFolder(page, files);
      // A phone has them in the row under the photo.
      if (device === "computer") await enter(page, "Library");
      for (const [name, why] of told) {
        await expect(inList(page, name)).toHaveAccessibleDescription(
          new RegExp(why.replaceAll(".", "\\.")),
        );
      }
      for (const name of ["1-fine.JPG", "2-whole.ARW"]) {
        await expect(inList(page, name)).toHaveAccessibleDescription("");
      }
    });
  });
}

test("a file that can't be shown says so in its place", async ({ page }) => {
  await openFolder(page, files);
  await expect(photo(page, "1-fine.JPG")).toBeVisible();
  for (const [name, why] of told.slice(1)) {
    await select(page, name);
    await expect(page.getByRole("heading", { name: why })).toBeVisible();
    // Once is enough, with a sign on the title.
    await expectWarned(page, "Preview", new RegExp(why.replaceAll(".", "\\.")));
    await expect(anyTrouble(page)).toHaveCount(0);
  }
});
