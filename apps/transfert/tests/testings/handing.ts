import type { Page } from "@playwright/test";
import { expect } from "@playwright/test";
import { pageScript, scriptPage } from "@shikanime-studio/config/page-script";
import { developmentSite } from "@shikanime-studio/design/ports";

const site = developmentSite("fade");
const entry = new URL("handing-page.ts", import.meta.url);

const handedTo = /\/\?handover=[\da-f-]{36}$/;

interface Work {
  readonly title: string;
  readonly message: string;
  readonly names: readonly string[];
}

/** Fade, as far as Transfert sees it. */
export interface Fade {
  /** The pages that were asked of it. */
  readonly asked: string[];
  /** Hands files over as Fade does, up to the page of Transfert. */
  readonly handOver: (work: Work) => Promise<void>;
}

/** Stands in for Fade, with the real way to hand files over. */
export async function serveFade(page: Page): Promise<Fade> {
  const asked: string[] = [];
  // A page that a test makes up counts as one of the internet, which asks
  // before it opens something on this machine.
  await page
    .context()
    .grantPermissions(["local-network-access"], { origin: site });
  await page.route(`${site}/**`, async (route) => {
    const { pathname } = new URL(route.request().url());
    asked.push(pathname);
    await route.fulfill(
      pathname === "/hand"
        ? scriptPage("Fade", await pageScript(entry))
        : scriptPage("Fade"),
    );
  });
  return {
    asked,
    handOver: async (work) => {
      const said = encodeURIComponent(JSON.stringify(work));
      // A new dev server may reload the page out of sight while it compiles.
      await expect(async () => {
        await page.goto("about:blank");
        await page.goto(`${site}/hand#${said}`);
        await expect(page).toHaveURL(handedTo, {
          timeout: 25_000,
        });
      }).toPass({ timeout: 90_000 });
    },
  };
}
