import { expect } from "vitest";
import { type Locator, page, userEvent } from "vitest/browser";

const openByKeyboard = async (key: Locator, within: Locator) => {
  await userEvent.tab();
  await expect.element(key).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  await userEvent.tab();
  await expect.element(within).toHaveFocus();
};

const closeByKeyboard = async (key: Locator, within: Locator) => {
  await userEvent.keyboard("{Escape}");
  await expect.element(within).not.toBeVisible();
  await expect.element(key).toHaveFocus();
};

/**
 * Opens the panel of the page's first key, goes to what is first in it, and
 * closes it with Escape. The key then has the focus again, and says its name.
 * An error that nobody catches, as of two popovers at once, fails the test.
 */
export async function expectNameAfterPanel(
  key: Locator,
  within: Locator,
  name: string,
): Promise<void> {
  const bubble = page.getByRole("tooltip");
  await openByKeyboard(key, within);
  // While it shows, Escape is for the bubble alone.
  await expect.element(bubble).not.toBeInTheDocument();
  await closeByKeyboard(key, within);
  await expect.element(bubble).toHaveTextContent(name);
}
