import type { Locator, Page } from "@playwright/test";
import { expect } from "@playwright/test";

/** What is told of something wrong in the place that it is about. */
export const trouble = (page: Page, text: string): Locator =>
  page.locator("[data-trouble]", { hasText: text });

/** Anything wrong at all, in any place. */
export const anyTrouble = (page: Page): Locator => trouble(page, "");

/** The title of a tile, open or behind another one. */
const titleOf = (page: Page, tile: string): Locator =>
  page.getByRole("tab", { name: tile, exact: true });

/** A text as it is, for where only a part of it is looked for. */
const Special = /[.*+?^${}()|[\]\\]/g;
const exactly = (text: string) =>
  new RegExp(text.replaceAll(Special, String.raw`\$&`));

/** Whether the title of a tile has the warning sign, and says why. */
export const expectWarned = (page: Page, tile: string, why: string | RegExp) =>
  expect(titleOf(page, tile)).toHaveAccessibleDescription(why);

export const expectNotWarned = (page: Page, tile: string) =>
  expect(titleOf(page, tile).locator(".studio-warning-icon")).toHaveCount(0);

/** What a tile tells of something wrong, and its title with it. */
export async function troubleIn(
  page: Page,
  tile: string,
  text: string,
): Promise<Locator> {
  const told = trouble(page, text);
  await expect(told).toBeVisible();
  await expectWarned(page, tile, exactly(text));
  await told.locator(".studio-off__key, .studio-off__sign").click();
  await expect(
    page.locator(".studio-trouble__what", { hasText: text }),
  ).toBeVisible();
  return told;
}
