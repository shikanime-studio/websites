import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import { accountsSite, answerForAccounts, someone } from "../testings/accounts";

const signInKey = (page: Page) =>
  page.getByRole("banner").getByRole("button", { name: "Sign in" });

for (const width of [1280, 320]) {
  test(`the header shows who is signed in, and lets them out: ${String(width)}`, async ({
    page,
  }) => {
    const user = await generated("Who", someone);
    await answerForAccounts(page, user);
    await page.setViewportSize({ width, height: 720 });
    await page.goto("/");
    const menu = page.getByRole("button", { name: user.name });
    await expect(menu).toBeInViewport({ ratio: 1 });
    await menu.click();
    const panel = page.getByRole("menu");
    await expect(panel).toBeInViewport({ ratio: 1 });
    await expect(panel.getByText(user.email)).toBeVisible();
    await panel.getByRole("menuitem", { name: "Sign out" }).click();
    await expect(signInKey(page)).toBeInViewport({ ratio: 1 });
  });
}

test("signing in goes to Accounts, which knows the page to come back to", async ({
  page,
}) => {
  await answerForAccounts(page, null);
  await page.route(`${accountsSite}/login?**`, (route) =>
    route.fulfill({ contentType: "text/html", body: "Accounts" }),
  );
  await page.goto("/legal/terms/");
  await signInKey(page).click();
  await expect(page).toHaveURL(
    `${accountsSite}/login?${new URLSearchParams({ site: "/legal/terms/" }).toString()}`,
  );
});

test("it says so when signing out does not work", async ({ page }) => {
  const user = await generated("Who", someone);
  await answerForAccounts(page, user);
  await page.goto("/");
  await page.getByRole("button", { name: user.name }).click();
  await page.route(`${accountsSite}/**`, (route) => route.abort());
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  const said = page
    .getByRole("region", { name: "Notifications" })
    .getByRole("alert");
  await expect(said).toContainText("did not answer");
  await expect(said).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole("button", { name: user.name })).toBeVisible();
});

test("the site is there when Accounts is not", async ({ page }) => {
  await page.route(`${accountsSite}/**`, (route) => route.abort());
  await page.goto("/");
  await expect(signInKey(page)).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});
