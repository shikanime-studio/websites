import type { Locator, Page } from "@playwright/test";
import { expect } from "@playwright/test";

const signName = /^Needs attention: /;

/** The warning sign of the header, there only while something is wrong. */
export const warningSign = (page: Page): Locator =>
  page.getByRole("button", { name: signName });

/** The line on this behind the sign, whether or not that is opened. */
export const trouble = (page: Page, text: string): Locator =>
  page.locator("#studio-attention li", { hasText: text });

/** What the sign says about this, once it says it and is opened. */
export async function troubleWith(page: Page, text: string): Promise<Locator> {
  const told = trouble(page, text);
  await expect(told).toBeAttached();
  await warningSign(page).click();
  await expect(told).toBeVisible();
  return told;
}
