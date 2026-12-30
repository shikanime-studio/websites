import { expect, test } from "@playwright/test";

test("a card is called once its name is written", async ({ page }) => {
  await page.goto("/");
  const cards = page.getByRole("region", { name: /A duel begins/ });
  const state = cards.getByRole("status");
  await expect(cards.getByRole("img", { name: "Dream Seal" })).toHaveCount(0);

  await cards.getByRole("button", { name: "Write its name Reimu" }).click();
  await expect(cards.getByRole("img", { name: "Dream Seal" })).toBeVisible();
  await expect(state).toHaveText("It holds. The others are still blank.");
  await expect(
    cards.getByRole("button", { name: "Call it again Reimu" }),
  ).toBeVisible();

  for (const name of ["Marisa", "Cirno", "Remilia"]) {
    await cards.getByRole("button", { name: `Write its name ${name}` }).click();
  }
  await expect(state).toHaveText(
    "All four hold. The rest of Gensokyo is waiting.",
  );
});

test.describe("without scripts", () => {
  test.use({ javaScriptEnabled: false });

  test("the names are there, and nothing that would not work", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.getByText("Master Spark")).toBeVisible();
    await expect(page.getByRole("main").getByRole("button")).toHaveCount(0);
  });
});
