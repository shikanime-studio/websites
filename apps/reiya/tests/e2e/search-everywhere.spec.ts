import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import {
  goTo,
  lookFor,
  results,
  testStudioSearch,
} from "@shikanime-studio/config/studio-search";
import * as fc from "fast-check";
import { shownCards } from "../testings/cards";

testStudioSearch("/guide");

test("a card opens from any page, by its name", async ({ page }) => {
  await page.goto("/following");
  const cards = await shownCards(page.getByRole("tabpanel"));
  const { title } = await generated("The item", fc.constantFrom(...cards));
  await page.goto("/settings");
  await goTo(page, title, title);
  await expect(
    page.getByRole("heading", { level: 1, name: title }),
  ).toBeVisible();
});

test("what has no name here is looked for in all of Reiya", async ({
  page,
}) => {
  const words = await generated(
    "The words",
    fc.stringMatching(/^[\u16A0-\u16EA]{3,12}$/),
  );
  await page.goto("/settings");
  await lookFor(page, words);
  await expect(results(page)).toHaveCount(1);
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    `Results for “${words}”`,
  );
});
