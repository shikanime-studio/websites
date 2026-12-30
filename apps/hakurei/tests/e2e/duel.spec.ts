import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";

const duelOn = (page: Page) => {
  const duel = page.getByRole("region", { name: /Danmaku you can/ });
  return {
    said: duel.getByRole("status"),
    // A cell has no words: 1 is far from the marks, 8 right beside them.
    cell: (index: number) => duel.locator(`[data-cell="${String(index)}"]`),
    board: duel.locator("[data-board]"),
    cast: duel.getByRole("button", { name: /Cast Dream Seal/ }),
    end: duel.getByRole("button", { name: "End turn" }),
    again: duel.getByRole("button", { name: "Try another answer" }),
  };
};

test("the card has four answers, one after the other", async ({ page }) => {
  await page.goto("/");
  const { said, cell, cast, end, again } = duelOn(page);

  await end.click();
  await expect(said).toContainText("17 damage");

  await again.click();
  await cell(1).click();
  await end.click();
  await expect(said).toContainText("missed on purpose");

  await again.click();
  await cell(8).click();
  await end.click();
  await expect(said).toContainText("a point more");

  await again.click();
  await cast.click();
  await expect(said).toContainText("cracking");
  await cast.click();
  await expect(said).toContainText("comes apart");
  await expect(end).toBeHidden();
});

test("a turn can be played with the keyboard alone", async ({ page }) => {
  await page.goto("/");
  const { said, board, end, again } = duelOn(page);

  // The keys are there once the page can be played.
  await expect(end).toBeVisible();
  await board.focus();
  for (let step = 0; step < 3; step++) await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("Enter");
  await expect(said).toContainText("a point more");

  await again.press("Enter");
  await expect(board).toBeFocused();
  await expect(said).toContainText("arrow keys");
});
