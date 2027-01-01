import { randomUUID } from "node:crypto";
import { expect } from "@playwright/test";
import { expectSteady } from "@shikanime-studio/config/steady-page";
import { signIn } from "../testings/sign-in";
import { test } from "../testings/without-google";

/** What is on the screen while the server takes its time. */

test("a settings page keeps its title while its content is read", async ({
  page,
  baseURL,
}) => {
  const answer = await page.request.post("/api/auth/sign-up/email", {
    headers: { origin: baseURL ?? "" },
    data: {
      name: "Yuna",
      email: `yuna-${randomUUID()}@example.test`,
      password: "a-password-for-tests",
    },
  });
  expect(answer.status()).toBe(200);

  let letGo = () => {};
  const isLetGo = new Promise<void>((resolve) => {
    letGo = resolve;
  });
  await page.route("**/api/auth/list-sessions", async (route) => {
    await isLetGo;
    await route.continue();
  });
  await page.goto("/settings/security");
  // The first page of a cold server is compiled before it shows.
  await expect(
    page.getByRole("heading", { name: "Password and security" }),
  ).toBeVisible({ timeout: 20_000 });
  const loading = page.getByRole("status", { name: "Loading" });
  await expect(loading).toBeVisible();

  letGo();
  await expect(page.getByText("This device")).toBeVisible();
  await expect(loading).toHaveCount(0);
});

test("a part that can't be read says why, and is read again", async ({
  page,
}) => {
  await signIn(page);
  const sessions = "**/api/auth/list-sessions";
  await page.route(sessions, (route) => route.abort());
  await page.goto("/settings/security");
  const title = page.getByRole("heading", { name: "Password and security" });
  const again = page.getByRole("button", { name: "Try again" });
  await expect(page.getByRole("alert")).toContainText("did not answer");
  await expect(title).toBeVisible();

  // Still no answer: the words stay, and so does the page.
  await again.click();
  await expect(again).toBeEnabled();
  await expect(title).toBeVisible();

  await page.unroute(sessions);
  await again.click();
  await expect(page.getByText("This device")).toBeVisible();
  await expect(again).toHaveCount(0);
});

test("the pages of an account stay where they are while they load", async ({
  page,
}) => {
  await signIn(page);
  await expectSteady(page, [
    "/",
    "/settings",
    "/settings/profile",
    "/settings/security",
    "/preferences",
  ]);
});
