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

/** As the Accounts Center does for an address that it has checked. */
export function checkAddress(email: string) {
  execFileSync(
    "pnpm",
    [
      ...["exec", "wrangler", "d1", "execute", "transfert", "--local"],
      ...["--command", `update user set email_verified = 1 where email = '${email}'`],
    ],
    { stdio: "pipe" },
  );
}
