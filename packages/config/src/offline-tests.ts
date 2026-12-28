import type { BrowserContext, Page } from "@playwright/test";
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
  /** Changes its database, as someone else would. */
  readonly run: (sql: string) => void;
}

/**
 * Someone new, who is signed in in this browser. A build has no sign-in with a
 * password, so the session is put where the server looks for it.
 */
export async function someoneNew(
  context: BrowserContext,
  { baseURL, secret, run }: TestedServer,
): Promise<{ id: string; name: string }> {
  const id = randomUUID();
  const name = `Person ${id.slice(0, 8)}`;
  const token = randomBytes(24).toString("hex");
  const now = Math.floor(Date.now() / 1000);
  run(
    `insert into user (id, name, email, email_verified, created_at, updated_at)
       values ('${id}', '${name}', '${id}@example.com', 1, ${now}, ${now});
     insert into session (id, token, user_id, expires_at, created_at, updated_at)
       values ('${id}', '${token}', '${id}', ${now + 86_400}, ${now}, ${now});`,
  );
  const signature = createHmac("sha256", secret).update(token).digest("base64");
  await context.addCookies([
    {
      name: "better-auth.session_token",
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

/** A toast says that there is no connection, for as long as there is none. */
export function saysWhenOffline(path = "/"): void {
  for (const width of [320, 1280]) {
    test(`a window of ${String(width)} says that the connection is gone`, async ({
      context,
      page,
    }) => {
      await page.setViewportSize({ width, height: 800 });
      await visit(page, path);
      const toast = page.locator("[data-toast-id]", {
        hasText: "No connection.",
      });
      await expect(toast).toHaveCount(0);
      await goOffline(context);
      await expect(toast).toBeInViewport({ ratio: 1 });
      // It keeps clear of the ways around the app.
      const box = await toast.boundingBox();
      const bars = page.locator(".studio-header, .studio-tabs:visible");
      for (const bar of await bars.all()) {
        const other = await bar.boundingBox();
        if (!box || !other) throw new Error("Something is not on the screen.");
        expect(
          box.y >= other.y + other.height || box.y + box.height <= other.y,
        ).toBe(true);
      }
      await context.setOffline(false);
      await expect(toast).toHaveCount(0, { timeout: 2000 });
    });
  }
}
