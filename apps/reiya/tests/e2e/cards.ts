import type { Locator, Page } from "@playwright/test";
import { expect } from "@playwright/test";
import { FOLLOWING_TABS } from "../../src/lib/following";

/** What a card says, read from the page as a visitor does. */
export interface ShownCard {
  title: string;
  maker: string;
  href: string;
}

const cardsIn = (place: Locator): Promise<ShownCard[]> =>
  place.locator("h3:has(a)").evaluateAll((titles) =>
    titles.map((title) => ({
      title: title.textContent,
      maker: title.parentElement?.querySelector("img")?.alt ?? "",
      href: title.querySelector("a")?.getAttribute("href") ?? "",
    })),
  );

/** The cards of a gallery, once they are there. */
export async function shownCards(place: Locator): Promise<ShownCard[]> {
  await expect(place.locator("h3").first()).toBeVisible();
  return cardsIn(place);
}

/** Everything that Reiya holds, by its kinds. */
export async function everyCard(page: Page): Promise<ShownCard[]> {
  const cards: ShownCard[] = [];
  for (const tab of FOLLOWING_TABS) {
    await page.goto(`/following?tab=${tab}`);
    cards.push(...(await shownCards(page.getByRole("tabpanel"))));
  }
  return cards;
}
