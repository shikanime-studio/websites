import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import { testReportedFailure } from "@shikanime-studio/config/reported-failure";
import * as fc from "fast-check";

/** The pages that are there without anyone signed in. */

testReportedFailure("/shikanime");

test("a page that is written here leads to its links", async ({ page }) => {
  const response = await page.goto("/shikanime");
  expect(response?.status()).toBe(200);
  await expect(page).toHaveTitle("Shikanime");
  await expect(page.getByRole("heading", { name: "@shikanime" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Instagram" })).toHaveAttribute(
    "href",
    "https://instagram.com/shikanime",
  );
});

test("an old address with a language still leads there", async ({ page }) => {
  const language = await generated(
    "The language",
    fc.constantFrom("en", "fr", "ja"),
  );
  const end = await generated("The end", fc.constantFrom("", "/"));
  await page.goto(`/${language}/william.phetsinorath${end}`);
  await expect(page).toHaveURL("/william.phetsinorath");
  await expect(page).toHaveTitle("William Phetsinorath");
});

test("the face smiles when it is asked to", async ({ page }) => {
  await page.goto("/shikanime");
  const smile = page.getByRole("checkbox", { name: "Smile" });
  const face = page.locator("label").filter({ has: smile });
  const happy = face.locator(".studio-picture").last();
  await expect(happy).toHaveCSS("opacity", "0");
  await face.click();
  await expect(smile).toBeChecked();
  await expect(happy).toHaveCSS("opacity", "1");
});

test("a page that does not exist offers those that do", async ({ page }) => {
  const nobody = await generated(
    "Nobody's handle",
    fc.stringMatching(/^zz[a-z0-9]{10}$/),
  );
  const response = await page.goto(`/${nobody}`);
  expect(response?.status()).toBe(404);
  await page.getByRole("link", { name: "@shikanime" }).click();
  await expect(page).toHaveTitle("Shikanime");
});

test("whoever is not signed in is told what Links is", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { level: 1, name: "All your links" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Make your page" }),
  ).toBeVisible();
});
