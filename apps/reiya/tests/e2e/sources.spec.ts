import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import * as fc from "fast-check";
import { shownCards } from "../testings/cards";

/** Those that the seed takes from its made-up source, by their Japanese name. */
const sample = fc.nat(9).map((half) => ({
  words: `見本${String(half * 2)}号`,
  page: `https://example.com/${String(half * 2)}`,
}));

test("a character is found by its Japanese name, and says where it comes from", async ({
  page,
}) => {
  const { words, page: origin } = await generated("The character", sample);
  await page.goto(`/explore?q=${encodeURIComponent(words)}`);
  const main = page.getByRole("main");
  await expect(main.getByText(/^1 match across/)).toBeVisible();
  const [card] = await shownCards(main);
  const title = card?.title ?? "";
  await expect(main.getByRole("img", { name: title })).toBeVisible();

  await page.waitForLoadState("networkidle");
  await main.getByRole("link", { name: title, exact: true }).last().click();
  const window = page.getByRole("dialog", { name: title });
  await expect(window.getByRole("heading", { name: title })).toBeVisible();
  await expect(window.getByText(card?.maker ?? "")).toBeVisible();
  await expect(
    window.getByRole("link", { name: "Sample source" }),
  ).toHaveAttribute("href", origin);
  await expect(
    window.getByRole("link", { name: "Sample license" }),
  ).toBeVisible();
  // Nobody sells it.
  await expect(window.getByText("Request this style")).toHaveCount(0);
});
