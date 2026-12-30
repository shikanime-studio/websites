import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import { expectSteady } from "@shikanime-studio/config/steady-page";
import * as fc from "fast-check";
import { person, plan } from "./people";

const word = fc.stringMatching(/^[A-Z][a-z]{5,10}$/);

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
  const headline = page.getByLabel("Headline");
  await expect(loading(page).first()).toBeVisible();
  await expect(headline).toHaveCount(0);

  letGo();
  await expect(headline).toBeVisible();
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

test("the page of a sortie is drawn once, with the copy on the device", async ({
  browser,
}) => {
  const host = await person(browser, await generated("host", word));
  const link = await plan(host, {
    kind: "Outing",
    title: await generated("title", word),
  });
  const { page } = host;
  const faults: string[] = [];
  page.on("console", (message) => {
    if (message.text().includes("ydrat")) faults.push(message.text());
  });
  page.on("pageerror", ({ message }) => faults.push(message));
  for (let visit = 0; visit < 5; visit += 1) {
    await page.goto(link);
    await expect(
      page.getByRole("button", { name: "Add a place" }),
    ).toBeVisible();
  }
  expect(faults).toEqual([]);
});

test("the pages of who is signed in stay where they are while they load", async ({
  browser,
}) => {
  const host = await person(browser, await generated("host", word));
  const link = await plan(host, {
    kind: "Outing",
    title: await generated("title", word),
  });
  await expectSteady(host.page, [
    "/",
    "/new",
    "/profile",
    "/settings",
    new URL(link, host.page.url()).pathname,
  ]);
});
