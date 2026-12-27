import { expect, test } from "@playwright/test";
import { fixture, openFolder } from "./folder";

test("the photo editor boots", async ({ page }) => {
  const response = await page.goto("/");

  expect(response?.status()).toBe(200);
  await expect(page).toHaveTitle(/Fade/);
});

test("the editor has the header and the footer of every app", async ({
  page,
}) => {
  test.setTimeout(90_000);
  // A lower window leaves the room to the photo.
  await page.setViewportSize({ width: 1440, height: 1000 });
  await openFolder(page, [fixture("_DSC0385.JPG")]);
  const header = page.getByRole("banner");
  await expect(header.getByRole("button", { name: "Apps" })).toBeVisible();
  await expect(header.getByRole("link", { name: "Sign in" })).toHaveAttribute(
    "href",
    "/api/studio/login",
  );
  await expect(
    page
      .getByRole("navigation", { name: "Footer" })
      .getByRole("link", { name: "Transfert" }),
  ).toBeInViewport({ ratio: 1 });
});

test("the header fits the smallest phone", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/");
  await expect(
    page.getByRole("banner").getByRole("link", { name: "Sign in" }),
  ).toBeInViewport({ ratio: 1 });
});
