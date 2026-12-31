import type { Page } from "@playwright/test";
import { expect } from "@playwright/test";

/**
 * A click before the page is alive does nothing, and gives no error. The first
 * page of a new development server takes its time: the app is compiled then. Its
 * network may never be quiet, so this looks at the page instead.
 */
export async function whenAlive(page: Page) {
  await expect
    .poll(
      () =>
        page
          .evaluate(() =>
            Array.from(document.querySelectorAll("button")).some((button) =>
              Object.keys(button).some((key) => key.startsWith("__reactProps")),
            ),
          )
          // The page was left, or a new server loads it again.
          .catch(() => false),
      { timeout: 20_000 },
    )
    .toBe(true);
}
