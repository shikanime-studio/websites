import { readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";
import { goOffline, visit } from "@shikanime-studio/config/offline-tests";
import { goTo } from "@shikanime-studio/config/studio-search";
import * as fc from "fast-check";
import { addressOf, pathOf } from "../../src/lib/addresses";

const folder = fileURLToPath(new URL("../../docs", import.meta.url));
const addresses = readdirSync(folder, { encoding: "utf8", recursive: true })
  .filter((path) => path.endsWith(".md"))
  .map((path) => addressOf(pathOf(path.slice(0, -3))));

test("every page opens without a connection, once one was opened", async ({
  context,
  page,
}) => {
  await visit(page);
  await goOffline(context);
  const tab = await context.newPage();
  await fc.assert(
    fc.asyncProperty(fc.constantFrom(...addresses), async (address) => {
      await tab.goto(address);
      await expect(tab.getByRole("heading", { level: 1 })).toBeVisible();
      await expect(tab.locator('link[rel="canonical"]')).toHaveAttribute(
        "href",
        new RegExp(`${address}$`),
      );
    }),
    { numRuns: 25 },
  );
});

test("any part of the site is found without a connection", async ({
  context,
  page,
}) => {
  await visit(page);
  await goOffline(context);
  // The first page was opened before the site was kept. It says so, and stays.
  await page.keyboard.press("Control+k");
  await expect(
    page.locator("[data-toast-id]", { hasText: "There is no connection." }),
  ).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

  await page.goto("/products/");
  await goTo(page, "kinds of page docs", "Kinds of page");
  await expect(page).toHaveURL("/products/docs/#kinds-of-page");
  await expect(
    page.getByRole("heading", { name: "Kinds of page" }),
  ).toBeInViewport();
});

test("diagrams are drawn without a connection", async ({ context, page }) => {
  await visit(page);
  await goOffline(context);
  await page.goto("/products/transfert/architecture/");
  await expect(page.locator(".diagram svg").first()).toBeVisible();
});
