import type { Locator, Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { SampleId, samples, Script } from "../testings/sample";

/** Opening a link, against the real server, database and bucket. */

const [photo, raf, sound] = samples.map(({ name }) => name) as [
  string,
  string,
  string,
];

const Range = "range";

const open = (page: Page, name: string) =>
  page.getByRole("button", { name: `Preview ${name}` }).click();

const isDrawn = (page: Page, name: string) =>
  expect
    .poll(() =>
      page
        .getByRole("img", { name, exact: true })
        .evaluate((image) => (image as HTMLImageElement).naturalWidth),
    )
    .toBeGreaterThan(0);

test.beforeEach(async ({ page }) => {
  // A new dev server may reload the page while it compiles the app.
  await expect(async () => {
    await page.goto(`/t/${SampleId}`);
    await expect(page.getByText("5 files ready")).toBeVisible({
      timeout: 10_000,
    });
  }).toPass({ timeout: 60_000 });
});

test("every kind of file can be looked at before it is saved", async ({
  page,
}) => {
  const ranges: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes(`${SampleId}/1`)) {
      ranges.push(request.headers()[Range] ?? "all");
    }
  });
  await page.reload();
  await open(page, photo);
  const dialog = page.getByRole("dialog");
  await isDrawn(page, photo);
  await expect(dialog.getByText("1 / 5")).toBeVisible();
  await expect(
    dialog.getByRole("button", { name: "Previous file" }),
  ).toHaveCount(0);

  // The JPEG in the RAF, without the megabyte that comes after it.
  await page.keyboard.press("ArrowRight");
  await isDrawn(page, raf);
  expect(new Set(ranges).size).toBe(2);
  expect(ranges).not.toContain("all");

  await dialog.getByRole("button", { name: "Next file" }).click();
  await expect
    .poll(() =>
      dialog
        .getByLabel(sound, { exact: true })
        .evaluate((audio) => (audio as HTMLAudioElement).duration),
    )
    .toBeCloseTo(1);

  await dialog.getByRole("button", { name: "Next file" }).click();
  await expect(dialog.getByText(Script)).toBeVisible();

  await dialog.getByRole("button", { name: "Next file" }).click();
  await expect(dialog.getByText("Preview not available")).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Next file" })).toHaveCount(
    0,
  );

  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
});

for (const size of [
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
]) {
  test(`nothing covers an open file at ${String(size.width)} pixels`, async ({
    page,
  }) => {
    await page.setViewportSize(size);
    await open(page, photo);
    await isDrawn(page, photo);
    const dialog = page.getByRole("dialog");
    // Nothing is chosen for them, with a mark and a bubble over the file.
    await expect(dialog.locator("a:focus, button:focus")).toHaveCount(0);
    const boxOf = async (part: Locator) => {
      const box = await part.boundingBox();
      if (!box) throw new Error("It is not on the page");
      return box;
    };
    const image = await boxOf(dialog.getByRole("img", { name: photo }));
    const download = await boxOf(
      dialog.getByRole("link", { name: `Download ${photo}` }),
    );
    const close = await boxOf(
      dialog.getByRole("button", { name: "Close preview" }),
    );
    // Both are in one row over the file, one right beside the other.
    expect(download.y).toBe(close.y);
    expect(download.height).toBe(close.height);
    expect(close.x - (download.x + download.width)).toBeLessThanOrEqual(8);
    expect(close.x).toBeGreaterThan(download.x);
    expect(image.y).toBeGreaterThanOrEqual(close.y + close.height);
  });
}

test("going back on a phone closes the file, not the transfer", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const dialog = page.getByRole("dialog");
  await open(page, photo);
  await expect(dialog.getByText("1 / 5")).toBeVisible();
  await dialog.getByRole("button", { name: "Next file" }).click();
  await expect(dialog.getByText("2 / 5")).toBeVisible();

  await page.reload();
  await expect(dialog.getByText("2 / 5")).toBeVisible();

  await page.goBack();
  await expect(dialog).toHaveCount(0);
  await expect(page).toHaveURL(`/t/${SampleId}`);
  await expect(page.getByText("5 files ready")).toBeVisible();
});

test("one of several files can be saved under its own name", async ({
  page,
}) => {
  await open(page, sound);
  const download = page.waitForEvent("download");
  await page.getByRole("link", { name: `Download ${sound}` }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe(sound);
  expect(readFileSync(await file.path())).toEqual(samples[2]!.buffer);
});

test("a web page that was sent does not run on this site", async ({ page }) => {
  await page.goto(`/api/t/${SampleId}/3?preview`);
  await expect(page.getByText(Script)).toBeVisible();
  await expect(page).not.toHaveTitle("taken over");
});

test("a part of a file is that part of it", async ({ request }) => {
  const url = `/api/t/${SampleId}/0?preview`;
  const { buffer } = samples[0]!;
  const some = await request.get(url, { headers: { range: "bytes=10-19" } });
  expect(some.status()).toBe(206);
  expect(some.headers()["content-range"]).toBe(
    `bytes 10-19/${String(buffer.length)}`,
  );
  expect(await some.body()).toEqual(buffer.subarray(10, 20));
  const past = await request.get(url, {
    headers: { range: "bytes=99999999-" },
  });
  expect(past.status()).toBe(416);
  const all = await request.get(url);
  expect(all.status()).toBe(200);
  expect(await all.body()).toEqual(buffer);
});
