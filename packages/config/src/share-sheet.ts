import type { Page } from "@playwright/test";

/**
 * Stands in for the sheet of the phone, which no test can press. Gives what
 * was sent through it since the page was opened.
 */
export async function answerShareSheet(page: Page) {
  const addresses: string[] = [];
  await page.exposeFunction("keepShared", (address: string) => {
    addresses.push(address);
  });
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "share", {
      configurable: true,
      value: async ({ url }: ShareData) => {
        await Reflect.get(window, "keepShared")(url);
      },
    });
  });
  return () => addresses;
}
