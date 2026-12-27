import { expect, test } from "@playwright/test";
import { fixture, openFolder } from "./folder";

/** Google Drive is in the code, and nobody is to see it yet. */
test("google Drive is not offered, also to who had it", async ({
  context,
  page,
}) => {
  test.setTimeout(120_000);
  const asked: string[] = [];
  context.on("request", (request) => {
    const { hostname } = new URL(request.url());
    if (/(?:^|\.)google(?:apis)?\.com$/.test(hostname)) asked.push(hostname);
  });
  await page.addInitScript(() => {
    localStorage.setItem("fade-drive-kind", `"google"`);
  });
  await openFolder(page, [fixture("_DSC0385.JPG")]);
  await page.getByRole("button", { name: "Export", exact: true }).click();
  await expect(page.getByRole("button", { name: "Export photo" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Save to drive" })).toHaveCount(
    0,
  );
  await page.getByRole("button", { name: "Settings" }).click();
  await expect(
    page.getByRole("button", { name: "Connect drive" }),
  ).toBeVisible();
  await expect(page.getByText(/google/i)).toHaveCount(0);
  expect(asked).toEqual([]);
});
