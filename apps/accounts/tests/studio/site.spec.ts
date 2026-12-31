import { expect, test } from "@playwright/test";
import { developmentSite } from "@shikanime-studio/design/ports";
import { menuOf, person, wayIn } from "../testings/people";
import { leaveGoogleOut } from "../testings/without-google";

/** The studio's own site, which asks Accounts who is there. */

const site = developmentSite("www");

test("who is signed in to Accounts is known on the studio's site, and signs out there", async ({
  browser,
}) => {
  const who = await person(browser);
  const { page } = who;
  await page.goto(`${site}/`);
  await expect(menuOf(who)).toBeVisible();

  await menuOf(who).click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  await expect(wayIn(page)).toBeVisible();
  await expect(menuOf(who)).toHaveCount(0);

  // It was their session in Accounts itself.
  await page.goto("/settings");
  await expect(wayIn(page)).toBeVisible();
});

test("signing in on a page of the site leads back to that page", async ({
  browser,
  context,
  page,
}) => {
  await leaveGoogleOut(context);
  await page.goto(`${site}/legal/terms/`);
  await wayIn(page).click();
  await expect(page).toHaveURL(/\/login\?site=/);
  const login = page.url();

  // Google, which no test can reach, would lead back to this address.
  const who = await person(browser);
  await who.page.goto(login);
  await expect(who.page).toHaveURL(`${site}/legal/terms/`);
  await expect(menuOf(who)).toBeVisible();
});

test("no link to Accounts leads to another site", async ({ browser }) => {
  const who = await person(browser);
  for (const path of [
    "//example.com",
    ".example.com",
    "@example.com",
    ":80@example.com",
    "https://example.com",
    "/\\example.com",
  ]) {
    await who.page.goto(`/login?${new URLSearchParams({ site: path })}`);
    await expect(
      who.page.getByRole("link", { name: "Open Accounts" }),
    ).toBeVisible();
    expect(new URL(who.page.url()).origin).toBe(developmentSite("accounts"));
  }
});
