import type { Locator } from "@playwright/test";

const Consent = /\/consent\?/;

/**
 * Presses the button in a window of an app that connects another one, and
 * allows what Accounts asks. That window closes by itself after it.
 */
export async function allowInWindow(
  dialog: Locator,
  other: string,
): Promise<void> {
  const asking = dialog.page().waitForEvent("popup");
  await dialog.getByRole("button", { name: `Connect ${other}` }).click();
  const asked = await asking;
  await asked.waitForURL(Consent, { timeout: 60_000 });
  const closed = asked.waitForEvent("close", { timeout: 60_000 });
  await asked.getByRole("button", { name: "Allow", exact: true }).click();
  await closed;
}
