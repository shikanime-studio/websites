import type { Page } from "@playwright/test";

const SHARE_URL = /\/s\/[0-9a-f]{32}$/;

/**
 * A real account, made the way the app makes one — except that the dev build
 * also enables better-auth's email/password provider, because a headless
 * browser cannot click through a Google consent screen. The provider is
 * compiled out of production builds (`import.meta.env.DEV` in `lib/auth.ts`).
 */
export async function signUp(page: Page, email: string, name: string) {
  await page.goto("/", { waitUntil: "networkidle" });
  const status = await page.evaluate(
    async ({ email, name }) => {
      const response = await fetch("/api/auth/sign-up/email", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email,
          password: "sorties-e2e-2026",
          name,
        }),
      });
      return response.status;
    },
    { email, name },
  );
  if (status !== 200 && status !== 422) {
    throw new Error(`sign-up failed with ${String(status)}`);
  }
  return status;
}

/** A unique address per test run, so reruns never collide on the unique index. */
export function uniqueEmail(prefix: string): string {
  return `${prefix}+${String(Date.now())}${String(Math.random()).slice(2, 7)}@example.com`;
}

/**
 * Creates a sortie through the composer and returns the share URL.
 * Deliberately uses the real controls: if the composer changes shape, this
 * fails, which is the whole point.
 */
export async function createSortie(
  page: Page,
  input: { title: string; place?: string; people?: string; duration?: string },
): Promise<string> {
  await page.goto("/new", { waitUntil: "networkidle" });
  await page.getByLabel("What is it?").fill(input.title);
  if (input.place) {
    await page.getByLabel("Where?").fill(input.place);
    // The suggestion list is debounced; wait for it rather than sleeping.
    const suggestion = page.locator("ul li button").first();
    await suggestion.waitFor({ state: "visible", timeout: 15_000 });
    await suggestion.click();
  }
  if (input.duration) {
    await page.getByRole("button", { name: input.duration, exact: true }).click();
  }
  if (input.people) {
    await page.getByLabel("Who?").fill(input.people);
  }
  await page.getByRole("button", { name: "Create and get link" }).click();
  await page.waitForURL(SHARE_URL, { timeout: 40_000 });
  return page.url();
}
