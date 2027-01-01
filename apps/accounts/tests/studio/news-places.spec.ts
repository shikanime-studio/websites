import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { developmentSite } from "@shikanime-studio/design/ports";
import { enterApp, person } from "../testings/people";

/** Where else the news comes is chosen in any app, which nobody has to leave. */

const choice = (page: Page, name: string) => page.getByRole("switch", { name });

test("the settings of an app choose where the news of all comes", async ({
  browser,
}) => {
  test.setTimeout(300_000);
  const who = await person(browser, { viewport: { width: 390, height: 844 } });
  const { page } = who;
  const settings = `${developmentSite("transfert")}/settings?section=notifications`;
  await enterApp(who, "transfert");
  await page.goto(settings);

  await test.step("by email, which Accounts then knows too", async () => {
    const byEmail = choice(page, "By email");
    await expect(byEmail).toBeEnabled({ timeout: 60_000 });
    await expect(byEmail).not.toBeChecked();
    await byEmail.click();
    await expect(byEmail).toBeChecked();
    await page.goto(
      `${developmentSite("accounts")}/preferences?section=notifications`,
    );
    await expect(byEmail).toBeChecked({ timeout: 60_000 });
    await page.goto(settings);
    await expect(byEmail).toBeChecked();
  });

  await test.step("on this device, in a window that can be closed", async () => {
    const onDevice = choice(page, "On this device");
    await expect(onDevice).toBeEnabled();
    const opening = page.waitForEvent("popup");
    await onDevice.click();
    const small = await opening;
    await expect(
      small.getByRole("heading", { name: "Notifications on this device" }),
    ).toBeVisible({ timeout: 60_000 });
    await small.close();
    await expect(onDevice).toBeEnabled();
    await expect(onDevice).not.toBeChecked();
    await expect(page).toHaveURL(settings);
  });
});
