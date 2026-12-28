import type { Browser, BrowserContext } from "@playwright/test";
import { test } from "@playwright/test";

/** What the tests of this worker opened, and which of them did. */
const opened = new Map<BrowserContext, string>();

/**
 * A browser of their own for one of the people in a test. Playwright only
 * closes its own `page`: what earlier tests opened would go on in the
 * background, and make each test slower than the one before. So it is closed
 * here, once another test asks for a browser.
 */
export async function ownBrowser(
  browser: Browser,
  options?: Parameters<Browser["newContext"]>[0],
): Promise<BrowserContext> {
  const { testId, repeatEachIndex, retry } = test.info();
  const now = [testId, repeatEachIndex, retry].join(" ");
  const over = [...opened].filter(([, asked]) => asked !== now);
  for (const [context] of over) {
    opened.delete(context);
    await context.close();
  }
  const context = await browser.newContext(options);
  opened.set(context, now);
  return context;
}
