import type { Person } from "./people";
import { expect } from "@playwright/test";
import { developmentSite } from "@shikanime-studio/design/ports";
import { answer, menuOf, pressUntil, wayIn } from "./people";

const transfert = developmentSite("transfert");

/**
 * Sends the photos that are open in Fade, as someone who was never in Transfert:
 * they sign in there with what they send already in place. Gives the link, and
 * leaves them where it is ready.
 */
export async function sendFromFade(
  who: Person,
  title: string,
): Promise<string> {
  const { page } = who;
  await page
    .getByRole("banner")
    .getByRole("link", { name: "Export", exact: true })
    .click();
  await page.getByRole("button", { name: "A Transfert link" }).click();
  await page.waitForURL(`${transfert}/?handover=*`, { timeout: 180_000 });
  await expect(page.getByText("1 file from Fade is ready.")).toBeVisible({
    timeout: 30_000,
  });
  await pressUntil(wayIn(page), () =>
    page.waitForURL(`${developmentSite("accounts")}/consent?**`, {
      timeout: 15_000,
    }),
  );
  await answer(page, "Allow");
  await page.waitForURL(`${transfert}/?handover=*`);
  await expect(menuOf(who)).toBeVisible();
  await expect(
    page.getByRole("textbox", { name: "Name", exact: true }),
  ).toHaveValue(title, { timeout: 30_000 });
  await page.getByRole("button", { name: "Get a link" }).click();
  await expect(page.getByText("Link ready")).toBeVisible({ timeout: 180_000 });
  return (await page.locator("code").textContent()) ?? "";
}
