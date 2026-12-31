import type { Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { expect } from "@playwright/test";
import { change } from "./database";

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

/** As if the time of the link had passed. */
export function expireTransfer(id: string) {
  change(`update transfer set expires_at = 1 where id = '${id}'`);
}
