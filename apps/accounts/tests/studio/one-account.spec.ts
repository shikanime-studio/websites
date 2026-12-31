import { expect, test } from "@playwright/test";
import { developmentSite } from "@shikanime-studio/design/ports";
import {
  answer,
  askToEnter,
  enterApp,
  menuOf,
  person,
  pressUntil,
  signedInApps,
  wayIn,
} from "../testings/people";

/** One account for every app, with the real Accounts behind each of them. */

test("one account opens every app, and signing out of one leaves the others", async ({
  browser,
}) => {
  test.setTimeout(600_000);
  const who = await person(browser);
  const { page } = who;
  for (const app of signedInApps) {
    await test.step(`they enter ${app}`, () => enterApp(who, app));
  }

  await test.step("Accounts lists all of them", async () => {
    await page.goto("/settings/security");
    for (const app of signedInApps) {
      const name = `${app.charAt(0).toUpperCase()}${app.slice(1)}`;
      await expect(
        page.getByRole("main").getByText(name, { exact: true }),
      ).toBeVisible();
    }
  });

  const [left, ...others] = signedInApps;
  await test.step(`they sign out of ${left}`, async () => {
    await page.goto(developmentSite(left));
    await expect(async () => {
      await menuOf(who).click();
      await page
        .getByRole("menuitem", { name: "Sign out" })
        .click({ timeout: 2000 });
    }).toPass();
    await expect(wayIn(page)).toBeVisible();
    await expect(menuOf(who)).toHaveCount(0);
  });
  for (const app of others) {
    await test.step(`they are still in ${app}`, async () => {
      await page.goto(developmentSite(app));
      await expect(menuOf(who)).toBeVisible();
    });
  }

  await test.step(`nothing is asked again on the way back to ${left}`, async () => {
    await page.goto(developmentSite(left));
    await expect(async () => {
      if (await wayIn(page).isVisible()) await wayIn(page).click();
      await expect(menuOf(who)).toBeVisible({ timeout: 15_000 });
    }).toPass({ timeout: 90_000 });
    await expect(page).toHaveURL(
      new RegExp(`^${developmentSite(left)}(?:/|$)`),
    );
  });
});

for (const app of signedInApps) {
  test(`who does not let ${app} in is told so, and can change their mind`, async ({
    browser,
  }) => {
    const who = await person(browser);
    const { page } = who;
    await askToEnter(who, app);
    await answer(page, "Not now");
    await page.waitForURL(`${developmentSite(app)}/sign-in-failed?**`);
    const calledOff = page.getByRole("heading", { name: "Sign-in called off" });
    await expect(calledOff).toBeVisible();
    await page.getByRole("link", { name: "Go back" }).click();
    await expect(wayIn(page)).toBeVisible();
    await expect(menuOf(who)).toHaveCount(0);

    // From the page that told them, which is not where they end up again. In
    // Fade it has no header, so they are at the start.
    if (app !== "fade") {
      await page.goBack();
      await expect(calledOff).toBeVisible();
    }
    await pressUntil(wayIn(page), () =>
      page.waitForURL(/\/consent\?/, { timeout: 15_000 }),
    );
    await answer(page, "Allow");
    await page.waitForURL(`${developmentSite(app)}/**`);
    await expect(menuOf(who)).toBeVisible();
    await expect(calledOff).toHaveCount(0);
  });
}
