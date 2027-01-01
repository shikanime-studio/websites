import type { Page } from "@playwright/test";
import { expect } from "@playwright/test";
import { NAME, signIn } from "../testings/sign-in";
import { test } from "../testings/without-google";

/** Transfert, which is another site than Accounts. */
const app = "http://localhost:5173";

const prompt = (page: Page) => page.frameLocator("iframe[title='Sign in']");
const enter = (page: Page) =>
  prompt(page).getByRole("button", { name: `Continue as ${NAME}` });
const userMenu = (page: Page) =>
  page.getByRole("banner").getByRole("button", { name: NAME });

test("one tap signs in to an app, on the page that was open", async ({
  page,
}) => {
  await signIn(page);
  await page.goto(app);
  await expect(
    prompt(page).getByText("Transfert will get your name"),
  ).toBeVisible();
  await page.evaluate(() => {
    Object.assign(window, { isSame: true });
  });
  await enter(page).click();

  await expect(userMenu(page)).toBeVisible();
  await expect(page.locator("iframe")).toHaveCount(0);
  expect(
    await page.evaluate(
      () => (window as unknown as { isSame?: boolean }).isSame,
    ),
  ).toBe(true);
  // The session is real: it is still there on a new page.
  await page.reload();
  await expect(userMenu(page)).toBeVisible();

  // What was allowed can be seen, and taken back.
  await page.goto("/settings/security");
  await expect(page.getByRole("main").getByText("Transfert")).toBeVisible();
});

test("the usual way takes over when the quiet one fails", async ({ page }) => {
  await signIn(page);
  // Accounts then has to ask, which only its own page can do.
  await page.route(/\/rpc\/?$/, (route) =>
    route.request().postData()?.includes("allowApp") === true
      ? route.abort()
      : route.continue(),
  );
  await page.goto(app);
  await enter(page).click();
  await expect(
    page.getByRole("heading", { name: "Allow access?" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Allow" }).click();
  await expect(userMenu(page)).toBeVisible();
  await expect(page).toHaveURL(`${app}/`);
});

test("who closes the prompt is left alone", async ({ page }) => {
  await signIn(page);
  await page.goto(app);
  await prompt(page).getByRole("button", { name: "Not now" }).click();
  await expect(enter(page)).toHaveCount(0);
  await page.reload({ waitUntil: "networkidle" });
  await expect(enter(page)).toHaveCount(0);
});

test("who signs out of an app is out of Accounts, and left alone", async ({
  page,
}) => {
  await signIn(page);
  await page.goto(app);
  await enter(page).click();
  await userMenu(page).click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  const way = (of: Page) =>
    of.getByRole("banner").getByRole("button", { name: "Sign in" });
  await expect(way(page)).toBeVisible();
  await expect(page.locator("iframe")).toHaveCount(0);

  // A new tab has nobody to offer either, as Accounts no longer knows them.
  const other = await page.context().newPage();
  await other.goto(app, { waitUntil: "networkidle" });
  await expect(way(other)).toBeVisible();
  await expect(enter(other)).toHaveCount(0);
  await other.goto("/settings/security");
  await expect(other).toHaveURL(/\/login/);
});

test("who is not signed in to Accounts is asked by Google", async ({
  page,
}) => {
  // Stands in for Google's script, and keeps what it was asked.
  await page.route("https://accounts.google.com/gsi/client", (route) =>
    route.fulfill({
      contentType: "text/javascript",
      body: `window.google = { accounts: { id: {
        initialize: (options) => { window.asked = options; },
        prompt: () => {
          const parent = document.getElementById(window.asked.prompt_parent_id);
          const button = document.createElement("button");
          button.textContent = "Google";
          button.onclick = () => window.asked.callback({ credential: "a-token" });
          parent.append(button);
        },
      } } };`,
    }),
  );
  let token: unknown;
  // Only Google can sign a token, so an account of the test answers for it.
  await page.route("**/api/auth/one-tap/callback", async (route) => {
    token = (route.request().postDataJSON() as { idToken: string }).idToken;
    const made = await page.request.post("/api/auth/sign-up/email", {
      headers: { origin: "http://localhost:3101" },
      data: {
        name: NAME,
        email: `google-${Date.now()}@example.test`,
        password: "playwright-password-123",
      },
    });
    expect(made.ok()).toBe(true);
    await route.fulfill({ json: { token: "" } });
  });
  await page.goto(app);
  await prompt(page).getByRole("button", { name: "Google" }).click();
  await expect(userMenu(page)).toBeVisible();
  expect(token).toBe("a-token");
});

test("Google is left alone where it would open a window", async ({ page }) => {
  // As in Firefox and Safari.
  await page.addInitScript(() => {
    Reflect.deleteProperty(window, "IdentityCredential");
  });
  const asked: string[] = [];
  page.on("request", (request) => {
    if (request.url().startsWith("https://accounts.google.com/")) {
      asked.push(request.url());
    }
  });
  await page.goto(app);
  await expect(
    page.getByRole("banner").getByRole("button", { name: "Sign in" }),
  ).toBeVisible();
  await page.waitForLoadState("networkidle");
  await expect(page.locator("iframe")).toBeHidden();
  expect(asked).toEqual([]);
});

test("only the studio can put the prompt in a page", async ({ page }) => {
  const response = await page.goto("/one-tap?app=fade");
  expect(response?.headers()["content-security-policy"]).toMatch(
    /^frame-ancestors http:\/\/localhost/,
  );
});

test("signing out ends the session, also once an app has used it", async ({
  page,
  playwright,
}) => {
  await signIn(page);
  const site = new URL(page.url()).origin;
  await page.goto(app);
  await enter(page).click();
  await expect(userMenu(page)).toBeVisible({ timeout: 20_000 });

  // A copy of what this browser is let in with, as on a shared computer.
  const copy = await playwright.request.newContext({
    baseURL: site,
    storageState: await page.context().storageState(),
  });
  const session = async () =>
    (await (await copy.get("/api/auth/get-session")).json()) as unknown;
  expect(await session()).not.toBeNull();

  await page.goto("/settings", { waitUntil: "networkidle" });
  await userMenu(page).click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  await expect(page).toHaveURL("/");
  expect(await session()).toBeNull();
  await copy.dispose();
});
