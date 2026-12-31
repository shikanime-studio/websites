import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import { ownBrowser } from "@shikanime-studio/config/own-browser";
import * as fc from "fast-check";
import { NAME, signIn } from "../testings/sign-in";

/** Taking back what can reach the account: other devices, and apps. */

const app = "http://localhost:5173";

test("the other devices can be signed out, and this one stays", async ({
  browser,
  page,
}) => {
  const count = await generated(
    "How many other devices",
    fc.integer({ min: 1, max: 3 }),
  );
  const who = await signIn(page);
  const others = [];
  for (let index = 0; index < count; index += 1) {
    const other = await (await ownBrowser(browser)).newPage();
    await signIn(other, who);
    others.push(other);
  }

  await page.goto("/settings/security");
  const devices = page.getByText(/^Signed in /);
  await expect(devices).toHaveCount(count);
  await page.getByRole("button", { name: "Sign out other devices" }).click();
  await expect(devices).toHaveCount(0);

  for (const other of others) {
    await other.goto("/settings");
    await expect(other).toHaveURL(/\/login$/);
  }
  await page.goto("/settings");
  await expect(
    page.getByRole("heading", { name: "Profiles and personal details" }),
  ).toBeVisible();
});

test("the access of an app can be seen, and taken back", async ({
  context,
  page,
}) => {
  await context.route("https://accounts.google.com/**", (route) =>
    route.abort(),
  );
  await signIn(page);
  await page.goto(app);
  await page
    .frameLocator("iframe[title='Sign in']")
    .getByRole("button", { name: `Continue as ${NAME}` })
    // The first one waits for both apps to be made.
    .click({ timeout: 20_000 });
  await expect(
    page.getByRole("banner").getByRole("button", { name: NAME }),
  ).toBeVisible();

  await page.goto("/settings/security");
  const main = page.getByRole("main");
  await expect(main.getByText("Transfert", { exact: true })).toBeVisible();
  await main.getByRole("button", { name: "Remove access" }).click();
  await expect(main.getByText("No apps yet")).toBeVisible();
  await page.reload();
  await expect(main.getByText("No apps yet")).toBeVisible();
});
