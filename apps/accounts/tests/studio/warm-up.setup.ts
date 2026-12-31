import type { AppName } from "@shikanime-studio/design/ports";
import { expect, test as setup } from "@playwright/test";
import {
  developmentPorts,
  developmentSite,
} from "@shikanime-studio/design/ports";
import { leaveGoogleOut } from "../testings/without-google";

/** What the stories open in each app, besides its first page. */
const pages: Partial<Record<AppName, readonly string[]>> = {
  accounts: ["/login", "/settings", "/consent"],
  boites: ["/bin", "/settings"],
  fade: ["/shared"],
  reiya: ["/explore"],
  support: ["/inbox"],
  transfert: ["/projects", "/drive"],
};

const isApp = (name: string): name is AppName =>
  Object.hasOwn(developmentPorts, name);

/** The first visit to new dev servers, which is slow. No test is about this. */
for (const app of Object.keys(developmentPorts).filter(isApp)) {
  setup(`the dev server compiles ${app}`, async ({ context, page }) => {
    await leaveGoogleOut(context);
    for (const path of ["/", ...(pages[app] ?? []), "/"]) {
      const address = app === "links" ? "/shikanime" : path;
      await page.goto(`${developmentSite(app)}${address}`, {
        waitUntil: "networkidle",
      });
    }
    await expect(page.getByRole("banner")).toBeVisible();
  });
}
