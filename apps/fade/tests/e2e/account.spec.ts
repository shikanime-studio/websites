import type { Page } from "@playwright/test";
import { once } from "node:events";
import { createServer } from "node:http";
import { expect, test } from "@playwright/test";
import {
  developmentPorts,
  developmentSite,
} from "@shikanime-studio/design/ports";
import * as fc from "fast-check";
import { fixture, openFolder, photo } from "./folder";

/** Signing in with a studio account, which the test answers for. */

const camera = fixture("_DSC0385.JPG");
const user = {
  id: "1",
  name: "Aiko Tanaka",
  email: "aiko@example.com",
  image: null,
};

const signIn = (page: Page) =>
  page.getByRole("banner").getByRole("link", { name: "Sign in" });

test("someone signs in, is named, and signs out", async ({ page }) => {
  let isSignedIn = false;
  await page.route("**/api/studio/session", (route) =>
    route.fulfill({ json: { user: isSignedIn ? user : null } }),
  );
  await page.route("**/api/studio/login", (route) => {
    isSignedIn = true;
    return route.fulfill({ status: 302, headers: { location: "/" } });
  });
  await page.route("**/api/studio/logout", (route) => {
    expect(route.request().method()).toBe("POST");
    isSignedIn = false;
    return route.fulfill({ status: 204 });
  });

  await openFolder(page, [camera]);
  await signIn(page).click();

  // The folder is still open when they come back.
  await expect(photo(page, camera.name)).toBeVisible();
  await expect(signIn(page)).toHaveCount(0);
  await page.getByRole("button", { name: user.name }).click();
  await expect(page.getByRole("menu").getByText(user.email)).toBeVisible();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  await expect(signIn(page)).toBeVisible();
  await expect(photo(page, camera.name)).toBeVisible();
});

/** Accounts, as far as Fade talks to it, on the port where it would be. */
async function answerForAccounts(person: object) {
  const server = createServer((request, response) => {
    const { pathname, searchParams } = new URL(
      request.url ?? "/",
      developmentSite("accounts"),
    );
    if (pathname === "/api/auth/oauth2/authorize") {
      // It asks them there, and sends them back with a code.
      const back = new URL(searchParams.get("redirect_uri") ?? "");
      back.searchParams.set("code", "code");
      back.searchParams.set("state", searchParams.get("state") ?? "");
      return response.writeHead(302, { location: back.toString() }).end();
    }
    const answer = pathname.endsWith("/userinfo")
      ? person
      : { access_token: "token" };
    return response
      .writeHead(200, { "content-type": "application/json" })
      .end(JSON.stringify(answer));
  });
  server.listen(developmentPorts.accounts);
  await once(server, "listening");
  return server;
}

const anyone = fc.record({
  sub: fc.uuid(),
  name: fc.stringMatching(/^[A-Z][a-z]{3,9}$/),
  email: fc.emailAddress({ size: "small" }),
});

test("Fade knows who comes back from Accounts, and no one else", async ({
  page,
}) => {
  const [person] = await fc.sample(anyone, { numRuns: 1 });
  const accounts = await answerForAccounts(person!);
  const answer = page.waitForResponse("**/api/studio/callback?**");
  try {
    await page.goto("/api/studio/login");
    await page.getByRole("button", { name: person!.name }).click();
    await expect(page.getByRole("menu").getByText(person!.email)).toBeVisible();

    // The same answer again, while they sign in another time.
    await page.request.get("/api/studio/login", { maxRedirects: 0 });
    await page.goto((await answer).url());
    await expect(page).toHaveURL(/\/sign-in-failed\?error=state_mismatch$/);
  } finally {
    accounts.close();
  }
});

test("Fade works when nobody can say who is signed in", async ({ page }) => {
  await page.route("**/api/studio/session", (route) =>
    route.fulfill({ status: 500, body: "No" }),
  );
  await openFolder(page, [camera]);
  await expect(signIn(page)).toBeVisible();
});
