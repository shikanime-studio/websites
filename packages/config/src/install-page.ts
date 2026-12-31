import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { Schema } from "effect";
import { expectAccessible } from "./accessible-page";
import { phone } from "./phone-page";
import { settingsKey } from "./settings-page";
import { whenAlive } from "./testings/when-alive";

const place = "studio-install";
const firefoxOnAndroid =
  "Mozilla/5.0 (Android 15; Mobile; rv:147.0) Gecko/147.0 Firefox/147.0";

const named = /^Install /;
const steps = /then press Install/;

const readMemory = Schema.decodeUnknownSync(
  Schema.fromJsonString(Schema.Struct({ _tag: Schema.String })),
);

/** What the app remembers of the invitation on this device. */
const remembered = async (page: Page) => {
  const kept = await page.evaluate((key) => localStorage.getItem(key), place);
  return kept === null ? undefined : readMemory(kept)._tag;
};

/** Opens the app as someone who came before, on an earlier day. */
export async function comeBack(page: Page, home: string) {
  await page.addInitScript((key) => {
    if (localStorage.getItem(key) !== null) return;
    localStorage.setItem(key, '{"_tag":"Seen","on":"2020-01-01"}');
  }, place);
  await page.goto(home);
  await whenAlive(page);
}

/** Stands in for a browser that can install the app. No test can make one. */
export const offerInstall = (page: Page) =>
  page.evaluate(() => {
    const event = new Event("beforeinstallprompt", { cancelable: true });
    window.dispatchEvent(
      Object.assign(event, {
        prompt: () => Promise.resolve({ outcome: "accepted" }),
      }),
    );
  });

/** Stands in for the card of Accounts that signs in, which comes first. */
async function withOneTap(page: Page, meanwhile: () => Promise<void>) {
  const card = await page.evaluateHandle(() => {
    const frame = document.createElement("div");
    frame.className = "studio-one-tap";
    frame.setAttribute("aria-hidden", "false");
    document.body.appendChild(frame);
    return frame;
  });
  await meanwhile();
  await card.evaluate((frame) => frame.remove());
}

/** The card that invites to install the app. */
export const invitation = (page: Page) =>
  page.getByRole("complementary", { name: named });

/**
 * Who comes back is invited to install the app from its first page, once, and
 * finds it behind the key of the settings at any time.
 */
export function testInstall(home: string) {
  test.describe("installing the app", () => {
    test("the browser that can do it is asked to, from the invitation", async ({
      page,
    }) => {
      await comeBack(page, home);
      await expect(invitation(page)).toHaveCount(0);
      await offerInstall(page);
      await expect(invitation(page)).toBeVisible();
      await withOneTap(page, () => expect(invitation(page)).toBeHidden());
      await invitation(page).getByRole("button", { name: "Install" }).click();
      await expect(invitation(page)).toHaveCount(0);
      await expect.poll(() => remembered(page)).toBe("Settled");
    });

    test("nobody is invited on the first visit", async ({ page }) => {
      await page.goto(home);
      await whenAlive(page);
      await offerInstall(page);
      await expect.poll(() => remembered(page)).toBe("Seen");
      await expect(invitation(page)).toHaveCount(0);
      await settingsKey(page).click();
      await expect(page.getByRole("button", { name: named })).toBeVisible();
    });
  });

  test.describe("installing the app in Firefox on a phone", () => {
    test.use({ ...phone(320), userAgent: firefoxOnAndroid });

    test("the invitation says what to press, and a no is for good", async ({
      page,
    }) => {
      await comeBack(page, home);
      const card = invitation(page);
      await expect(card).toContainText("then press Install");
      await expect(card).toBeInViewport({ ratio: 1 });
      await expectAccessible(page);
      const no = card.getByRole("button", { name: "No, thanks" });
      const { height } = (await no.boundingBox())!;
      expect(height).toBeGreaterThanOrEqual(40);
      await no.click();
      await expect(card).toHaveCount(0);
      await page.reload();
      await whenAlive(page);
      await expect.poll(() => remembered(page)).toBe("Settled");
      await expect(card).toHaveCount(0);
      await settingsKey(page).click();
      await expect(page.getByText(steps)).toBeVisible();
    });
  });
}
