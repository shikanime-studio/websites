import type { Page } from "@playwright/test";
import { expect } from "@playwright/test";
import { makeCamera } from "@shikanime-studio/companion/testings/camera";
import { shareKey } from "@shikanime-studio/config/connected-assistant";
import { generated } from "@shikanime-studio/config/generated";
import {
  DateTimeOriginalTagId,
  MakeTagId,
  ModelTagId,
} from "@shikanime-studio/images";
import { addExif, buildTiff } from "@shikanime-studio/images/testings/exif";
import * as fc from "fast-check";
import { test } from "../testings/companion";
import { button, listedPhoto, listedPhotos } from "../testings/controls";
import {
  createProject,
  enter,
  fixture,
  openFolder,
  press,
  slider,
} from "../testings/folder";

/** A camera on a cable, whose photos come in the open project. */

const own = fixture("_DSC0385.JPG");
const { bytes } = fixture("two-people.jpg");
const models = fc.constantFrom(
  "Fuji Fujifilm X-T5",
  "Sony Alpha-A7 IV (PC Control)",
);
/** As many shots as asked for, in the order that a camera counts them. */
const shots = (count: number) =>
  fc
    .nat({ max: 9999 - count })
    .map((first) =>
      Array.from(
        { length: count },
        (_, index) => `DSCF${String(first + index).padStart(4, "0")}.JPG`,
      ),
    );

const section = (page: Page) => page.getByRole("region", { name: "Camera" });

const expectShown = (page: Page, name: string) =>
  expect(listedPhoto(page, name).first()).toHaveAttribute(
    "aria-current",
    "true",
  );

test("photos come in the project, and open by themselves", async ({
  companion,
  page,
}) => {
  const [model, taken] = await generated("Shoot", fc.tuple(models, shots(4)));
  const [first = "", second = "", third = "", fourth = ""] = taken;
  const camera = makeCamera();
  await openFolder(page, [own]);
  await enter(page, "Library");
  await button(page, "Add photos").click();
  const dialog = page.getByRole("dialog", { name: "Add photos" });
  await dialog.getByRole("button", { name: "Connect a camera" }).click();
  await expect(dialog).toContainText("Start this on your computer");
  await companion.start([], { cameras: [camera.folder] });
  await expect(dialog).toContainText("No camera found yet");
  camera.plugIn(model);
  await expect(dialog).toContainText(`${model} is ready`);
  await page.keyboard.press("Escape");

  await enter(page, "Color");
  camera.press(first, bytes);
  await expectShown(page, first);
  camera.press(second, bytes);
  await expectShown(page, second);

  // Whoever went to another photo stays there.
  await listedPhoto(page, own.name).first().click();
  await expectShown(page, own.name);
  camera.press(third, bytes);
  await expect(listedPhotos(page)).toHaveCount(4);
  await expectShown(page, own.name);
  await listedPhoto(page, third).first().click();
  camera.press(fourth, bytes);
  await expectShown(page, fourth);

  // They are there for good, without the camera.
  await page.reload();
  await expect(listedPhotos(page)).toHaveCount(5);
});

test("a shoot begins with an empty project", async ({ companion, page }) => {
  const [model, [shot = ""]] = await generated(
    "Shoot",
    fc.tuple(models, shots(1)),
  );
  const camera = makeCamera();
  camera.plugIn(model);
  await companion.start([], { cameras: [camera.folder] });
  await page.goto("/?new=true");
  const dialog = page.getByRole("dialog", { name: "New project" });
  await expect(async () => {
    await dialog.getByRole("button", { name: "Connect a camera" }).click();
    await expect(dialog).toContainText("Photos come as you take them", {
      timeout: 2000,
    });
  }).toPass();
  await createProject(page, "Shoot");
  await page
    .getByRole("button", { name: /^Open / })
    .first()
    .click();
  await expect(section(page)).toContainText(`${model} is ready`);
  camera.press(shot, bytes);
  await expect(listedPhoto(page, shot).first()).toBeVisible();
  await button(page, "Add photos").click();
  await section(page)
    .getByRole("button", { name: "Disconnect the camera" })
    .click();
  await expect(section(page)).toContainText("Connect a camera");
});

/** What a camera of this name writes in a photo, at a time of its own. */
const notes = fc
  .record({
    model: fc.stringMatching(/^[A-Z]{2}-[A-Z1-9]{4}$/),
    day: fc.integer({ min: 10, max: 28 }),
    second: fc.integer({ min: 10, max: 59 }),
  })
  .map(({ model, day, second }) => ({
    model,
    name: `${model} 2027-01-${day} 13-26-${second}`,
    tiff: buildTiff({
      littleEndian: true,
      entries: [
        { tag: MakeTagId, value: "SONY" },
        { tag: ModelTagId, value: model },
      ],
      nested: [
        {
          tag: DateTimeOriginalTagId,
          value: `2027:01:${day} 13:26:${second}`,
        },
      ],
    }),
  }));

test("several cameras shoot at once, and no photo is mixed up", async ({
  companion,
  page,
}) => {
  const [one, other, [name = ""]] = await generated(
    "Notes",
    fc
      .tuple(notes, notes, shots(1))
      .filter(([first, second]) => first.model !== second.model),
  );
  const [first, second] = [makeCamera(), makeCamera()];
  first.plugIn("Fuji Fujifilm X-T4");
  await companion.start([], { cameras: [first.folder, second.folder] });
  await openFolder(page, [own]);
  await enter(page, "Library");
  await button(page, "Add photos").click();
  const dialog = page.getByRole("dialog", { name: "Add photos" });
  await dialog.getByRole("button", { name: "Connect a camera" }).click();
  await expect(dialog).toContainText("Fuji Fujifilm X-T4 is ready");
  second.take();
  second.plugIn("Sony Alpha-A7C II (PC Control)");
  await expect(dialog).toContainText(
    "Another app or another tab uses Sony Alpha-A7C II (PC Control)",
  );
  second.giveBack();
  await expect(dialog).toContainText(
    "Fuji Fujifilm X-T4 and Sony Alpha-A7C II (PC Control) are ready",
  );
  await page.keyboard.press("Escape");

  // Both cameras call their photo the same.
  await enter(page, "Color");
  first.press(name, addExif(bytes, one.tiff));
  await expectShown(page, `${one.name}.JPG`);
  second.press(name, addExif(bytes, other.tiff));
  await expectShown(page, `${other.name}.JPG`);
  await expect(listedPhotos(page)).toHaveCount(3);

  // Each goes on with the edits of its own photos, not with those of the other.
  await press(page, "Exposure", "ArrowRight", 5);
  const exposure = slider(page, "Exposure");
  const edited = (await exposure.getAttribute("aria-valuenow")) ?? "";
  const copyOf = (of: string) => listedPhoto(page, `${of} (2).JPG`).first();
  first.press("DSCF0011.JPG", addExif(bytes, one.tiff));
  await expect(copyOf(one.name)).toHaveAttribute("aria-current", "true");
  await expect(exposure).not.toHaveAttribute("aria-valuenow", edited);
  second.press("DSCF0011.JPG", addExif(bytes, other.tiff));
  await expect(copyOf(other.name)).toHaveAttribute("aria-current", "true");
  await expect(exposure).toHaveAttribute("aria-valuenow", edited);

  // A RAW that is counted as another file goes with its JPEG.
  second.press("DSCF0000.ARW", other.tiff);
  first.press("DSCF0000.JPG", bytes);
  await expect(listedPhoto(page, "DSCF0000.JPG").first()).toBeVisible();
  await expect(listedPhotos(page)).toHaveCount(6);
});

test("without a sign-in it is greyed, and says why", async ({ page }) => {
  await shareKey(page, null);
  await page.goto("/?new=true");
  await expect(button(page, "Connect a camera")).toBeDisabled();
  await expect(page.getByRole("dialog", { name: "New project" })).toContainText(
    "Sign in first",
  );
});

test.describe("on a phone", () => {
  test.use({
    ...{ viewport: { width: 360, height: 740 } },
    ...{ hasTouch: true, isMobile: true },
  });

  test("it is greyed, and says that it takes a computer", async ({ page }) => {
    await page.goto("/?new=true");
    const dialog = page.getByRole("dialog", { name: "New project" });
    await expect(button(page, "Connect a camera")).toBeDisabled();
    await expect(dialog).toContainText("Only on a computer");
  });
});
