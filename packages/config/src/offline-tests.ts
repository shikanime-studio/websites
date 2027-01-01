import type { BrowserContext, Locator, Page } from "@playwright/test";
import { createHmac, randomBytes, randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";

/** Opens a page, and waits until the app can do without a connection. */
export async function visit(page: Page, path = "/"): Promise<void> {
  await page.goto(path);
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
}

/** Cuts the connection, for the pages of the app and for its worker. */
export async function goOffline(context: BrowserContext): Promise<void> {
  await context.setOffline(true);
}

/** Where an app runs, and the secret that it signs its sessions with. */
export interface TestedServer {
  readonly baseURL: string;
  readonly secret: string;
  /** How its cookies start, when it is not a build. */
  readonly cookiePrefix?: string;
  /** Changes its database, as someone else would. */
  readonly run: (sql: string) => Promise<void> | void;
}

/**
 * Someone new, who is signed in in this browser. A build has no sign-in with a
 * password, so the session is put where the server looks for it.
 */
export async function someoneNew(
  context: BrowserContext,
  { baseURL, secret, cookiePrefix = "better-auth", run }: TestedServer,
): Promise<{ id: string; name: string }> {
  const id = randomUUID();
  const name = `Person ${id.slice(0, 8)}`;
  const token = randomBytes(24).toString("hex");
  const now = Math.floor(Date.now() / 1000);
  await run(
    `insert into user (id, name, email, email_verified, created_at, updated_at)
       values ('${id}', '${name}', '${id}@example.com', 1, ${now}, ${now});
     insert into session (id, token, user_id, expires_at, created_at, updated_at)
       values ('${id}', '${token}', '${id}', ${now + 86_400}, ${now}, ${now});`,
  );
  const signature = createHmac("sha256", secret).update(token).digest("base64");
  await context.addCookies([
    {
      name: `${cookiePrefix}.session_token`,
      value: encodeURIComponent(`${token}.${signature}`),
      url: baseURL,
      httpOnly: true,
    },
  ]);
  return { id, name };
}

/** What someone sees at each address when there is no connection. */
export function opensOffline(
  pages: Readonly<Record<string, string | RegExp>>,
  /** The first page they open, with a connection. */
  first = "/",
): void {
  for (const [path, title] of Object.entries(pages)) {
    test(`${path} opens without a connection, once the app was opened`, async ({
      context,
      page,
    }) => {
      await visit(page, first);
      await goOffline(context);
      // In a new tab: nothing is left of the first page.
      const tab = await context.newPage();
      await tab.goto(path);
      await expect(
        tab.getByRole("heading", { name: title }).first(),
      ).toBeVisible();
    });
  }
}

/** What is said over every page. It is also read out, from a hidden copy. */
const overPage = (page: Page): Locator =>
  page.getByRole("region", { name: "Notifications" });

/** What is said over the page once the connection is gone. */
export const connectionGone = (page: Page): Locator =>
  overPage(page).getByRole("status").filter({ hasText: "No connection." });

/** What is said over every page of a change that the server refused. */
export const refusedChange = (page: Page): Locator =>
  overPage(page)
    .getByRole("alert")
    .filter({ hasText: "The server refused this change." });

/** Someone is told of it once, and it goes when the connection is back. */
export function saysWhenOffline(path = "/"): void {
  for (const width of [320, 1280]) {
    test(`a window of ${String(width)} says that the connection is gone`, async ({
      context,
      page,
    }) => {
      await page.setViewportSize({ width, height: 800 });
      await visit(page, path);
      const gone = connectionGone(page);
      await expect(gone).toHaveCount(0);
      await goOffline(context);
      await expect(gone).toBeInViewport({ ratio: 1 });
      await context.setOffline(false);
      await expect(gone).toHaveCount(0, { timeout: 2000 });
    });
  }
}
