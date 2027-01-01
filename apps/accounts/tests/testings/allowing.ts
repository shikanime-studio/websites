import type { Locator } from "@playwright/test";

const Consent = /\/consent\?/;

/**
 * Presses a button that opens a window of an app, and allows what Accounts
 * asks there. That window closes by itself after it.
 */
export async function allowFrom(button: Locator): Promise<void> {
  const asking = button.page().waitForEvent("popup");
  await button.click();
  const asked = await asking;
  await asked.waitForURL(Consent, { timeout: 60_000 });
  const closed = asked.waitForEvent("close", { timeout: 60_000 });
  await asked.getByRole("button", { name: "Allow", exact: true }).click();
  await closed;
}

/** The same, for the button that connects another app. */
export const allowInWindow = (dialog: Locator, other: string): Promise<void> =>
  allowFrom(dialog.getByRole("button", { name: `Connect ${other}` }));
