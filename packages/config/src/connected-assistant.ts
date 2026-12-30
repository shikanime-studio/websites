import type { Page } from "@playwright/test";
import { expect } from "@playwright/test";

/** Lets an assistant use the app that is open, as a person does it. */
export async function connectAssistant(
  page: Page,
  /** What the assistant showed. */
  code: string,
  {
    settings = "/settings",
    may,
  }: {
    settings?: string;
    /** Left out where an assistant can only look. */
    may?: "Look only" | "Look and edit";
  } = {},
) {
  await page.goto(`${settings}?section=assistant`);
  const field = page.getByLabel("Code from the assistant");
  const connect = page.getByRole("button", { name: "Connect", exact: true });
  // What is typed before the page's scripts run is gone, and the same again
  // would not count as new.
  await expect(async () => {
    await field.fill("");
    await field.fill(code);
    await expect(connect).toBeEnabled({ timeout: 1000 });
  }).toPass();
  const choice = page.getByRole("radio", { name: "Look and edit" });
  if (may) await page.getByRole("radio", { name: may }).click();
  else await expect(choice).toHaveCount(0);
  await connect.click();
  await expect(page.getByText("Connected", { exact: true })).toBeVisible();
}
