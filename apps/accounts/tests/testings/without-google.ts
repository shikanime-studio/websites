import type { BrowserContext } from "@playwright/test";
import { test as base } from "@playwright/test";

/**
 * The tests are not to depend on Google, nor to ask it anything. One that is
 * about Google answers in its place, with a route of its own.
 */
export async function leaveGoogleOut(context: BrowserContext) {
  await context.route("https://accounts.google.com/**", (route) =>
    route.abort(),
  );
}

export const test = base.extend({
  context: async ({ context }, provide) => {
    await leaveGoogleOut(context);
    await provide(context);
  },
});
