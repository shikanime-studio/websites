import type { Locator, Page } from "@playwright/test";
import { expect, test } from "@playwright/test";

const namesOf = (page: Page) => page.locator(".cards .called");

/** The names that stick out of their card, which cuts them off. */
const cutOff = (names: Locator) =>
  names.evaluateAll((all) =>
    all
      .filter((name) => name.scrollWidth > name.parentElement!.clientWidth)
      .map(({ textContent }) => textContent),
  );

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

for (const address of ["/", "/fr/", "/ja/"]) {
  test(`every name fits its card at ${address}`, async ({ page }) => {
    await page.goto(address);
    await expect(namesOf(page)).toHaveCount(4);
    for (const width of [320, 390, 768, 1280]) {
      await page.setViewportSize({ width, height: 700 });
      // A new dev server may reload the page, just when it is measured.
      await expect(async () => {
        expect(await cutOff(namesOf(page)), `${String(width)}px`).toEqual([]);
      }).toPass({ timeout: 10_000 });
    }
  });
}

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
