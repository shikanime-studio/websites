import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

const photo = readFileSync(new URL("./fixtures/_DSC0385.JPG", import.meta.url));

/**
 * Drives the real worker over the real private file system: unit tests only
 * cover a stand-in for the sync access handles this depends on.
 */
test("an edit reaches the photo on save and survives a lost tab", async ({
  page,
}) => {
  await page.goto("/");
  const result = await page.evaluate(async (base64) => {
    const path = "/tests/testings/harness.ts";
    const { editAndLoseTab }: typeof import("../testings/harness") =
      await import(/* @vite-ignore */ path);
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
    return editAndLoseTab(bytes);
  }, photo.toString("base64"));

  expect(result).toMatchObject({
    status: "fresh",
    small: "X",
    smallSize: photo.length,
    restoredStatus: "restored",
    hasLongName: true,
    left: 0,
  });
  expect(result.bytesWritten).toBeLessThan(64);
  expect(result.width).toBeGreaterThan(0);
});
