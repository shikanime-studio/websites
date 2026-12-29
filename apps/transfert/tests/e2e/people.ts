import type { Page } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { expect } from "@playwright/test";

/** Who has a drive in the browser tests. */
export const DriveOwner = "drive-owner@example.com";

const password = "a-password-for-tests";

/**
 * Signs in for real. The Accounts Center is another site, so an account is
 * made with a password instead, which only works in development.
 */
export async function signIn(
  page: Page,
  email = `${randomUUID()}@example.com`,
) {
  const send = (path: string, data: object) =>
    page.request.post(`/api/auth/${path}/email`, {
      headers: { origin: "http://localhost:5173" },
      data: { email, password, ...data },
    });
  // An earlier run may have made it already.
  const made = await send("sign-up", { name: "Someone" });
  if (!made.ok()) expect((await send("sign-in", {})).status()).toBe(200);
}

function change(statement: string) {
  execFileSync(
    "pnpm",
    [
      ...["exec", "wrangler", "d1", "execute", "transfert", "--local"],
      ...["--command", statement],
    ],
    { stdio: "pipe" },
  );
}

/** As the Accounts Center does for an address that it has checked. */
export function checkAddress(email: string) {
  change(`update user set email_verified = 1 where email = '${email}'`);
}

/** As when someone let Transfert keep files in their Google Drive. */
export function connectGoogle(email: string, token: string) {
  const id = randomUUID();
  change(
    `insert into account (id, account_id, provider_id, user_id, access_token,
      access_token_expires_at, scope, created_at, updated_at)
     select '${id}', '${id}', 'google', id, '${token}', 4000000000,
      'openid,https://www.googleapis.com/auth/drive.file', 0, 0
     from user where email = '${email}'`,
  );
}

/** As if the link had been sent more than a week ago. */
export function expireTransfer(id: string) {
  change(`update transfer set expires_at = 1 where id like '${id}/%'`);
}

export const openDrive = (page: Page, title: string) =>
  // A new dev server may reload the page while it compiles the app.
  expect(async () => {
    await page.goto("/drive");
    await expect(page.getByRole("heading", { name: title })).toBeVisible({
      timeout: 10_000,
    });
  }).toPass({ timeout: 60_000 });
