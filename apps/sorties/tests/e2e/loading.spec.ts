import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { person } from "./people";

/** What is on the screen while the server takes its time. */

const loading = (page: Page) => page.getByRole("status", { name: "Loading" });

/** Keeps the answers at an address back until they are let go. */
async function hold(page: Page, address: string) {
  let letGo = () => {};
  const isLetGo = new Promise<void>((resolve) => {
    letGo = resolve;
  });
  await page.route(address, async (route) => {
    await isLetGo;
    await route.continue();
  });
  return () => letGo();
}

test("a profile can't be filled in before it has been read", async ({
  browser,
}) => {
  const { page } = await person(browser, "Yuna");
  const letGo = await hold(page, "**/rpc**");
  await page.goto("/profile");
  const handle = page.getByLabel("Handle");
  await expect(loading(page).first()).toBeVisible();
  await expect(handle).toHaveCount(0);

  letGo();
  await expect(handle).toBeVisible();
  await expect(loading(page)).toHaveCount(0);
});

test("no one is asked to sign in before it is known who they are", async ({
  browser,
}) => {
  const { page } = await person(browser, "Yuna");
  const letGo = await hold(page, "**/api/auth/get-session**");
  await page.goto("/sorties/1");
  const signIn = page.getByRole("main").getByRole("button", {
    name: "Sign in",
  });
  await expect(loading(page).first()).toBeVisible();
  await expect(signIn).toHaveCount(0);

  letGo();
  await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
  await expect(signIn).toHaveCount(0);
});
