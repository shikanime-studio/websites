import type { AppName } from "@shikanime-studio/design/ports";
import { expect, test as setup } from "@playwright/test";
import { developmentSite } from "@shikanime-studio/design/ports";
import { startedApps } from "../testings/apps";
import { leaveGoogleOut } from "../testings/without-google";

/** What the stories open in each app, besides its first page. */
const pages: Partial<Record<AppName, readonly string[]>> = {
  accounts: ["/login", "/settings", "/consent"],
  boites: ["/bin", "/settings"],
  fade: ["/?new=true"],
  links: ["/shikanime"],
  reiya: ["/explore"],
};

/** The first visit to new dev servers, which is slow. No test is about this. */
for (const app of startedApps) {
  setup(`the dev server compiles ${app}`, async ({ context, page }) => {
    await leaveGoogleOut(context);
    for (const path of ["/", ...(pages[app] ?? []), "/"]) {
      await page.goto(`${developmentSite(app)}${path}`, {
        waitUntil: "networkidle",
      });
    }
    await expect(page.getByRole("banner")).toBeVisible();
  });
}
