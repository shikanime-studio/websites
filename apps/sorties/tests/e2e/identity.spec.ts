import { expect, test } from "@playwright/test";
import { signUp, uniqueEmail } from "./helpers";

const SHARE_URL = /\/s\/[0-9a-f]{32}$/;

/**
 * Identity is the studio Accounts Center; Google is a capability attached
 * later. These tests pin the shape of both redirects without ever leaving the
 * machine — the endpoints are read from the JSON the auth handler returns.
 */
test("signing in redirects to the Accounts Center with the sorties client", async ({
  page,
}) => {
  await page.goto("/");

  const redirect = await page.evaluate(async () => {
    const response = await fetch("/api/auth/sign-in/social", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ provider: "accounts", callbackURL: "/" }),
    });
    const body = (await response.json()) as { url?: string };
    return { status: response.status, url: body.url ?? "" };
  });

  expect(redirect.status).toBe(200);
  // Decoded so the assertions read like the URL a person would see.
  const url = decodeURIComponent(redirect.url);
  expect(url).toContain(
    "accounts.shikanime.studio/api/auth/oauth2/authorize",
  );
  expect(url).toContain("client_id=sorties");
  expect(url).toMatch(/code_challenge=/);
  expect(url).toContain("code_challenge_method=S256");
});

test("connecting a calendar is a Google grant, not a studio sign-in", async ({
  page,
}) => {
  await signUp(page, uniqueEmail("grant"), "Grant Person");
  await page.goto("/new", { waitUntil: "load" });
  const title = page.getByLabel("What is it?");
  await title.waitFor({ state: "visible", timeout: 30_000 });
  await title.fill("Grant check");
  const submit = page.getByRole("button", { name: "Create and get link" });
  await submit.waitFor({ state: "visible", timeout: 30_000 });
  await submit.click();
  await page.waitForURL(SHARE_URL, { timeout: 40_000 });

  // The page offers the calendar connection by name.
  await expect(
    page.getByRole("button", { name: /Connect Google Calendar/ }),
  ).toBeVisible();

  const link = await page.evaluate(async () => {
    const response = await fetch("/api/auth/link-social", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        provider: "google",
        callbackURL: "/",
        scopes: [
          "https://www.googleapis.com/auth/calendar.freebusy",
          "https://www.googleapis.com/auth/calendar.events",
        ],
      }),
    });
    const body = (await response.json()) as { url?: string };
    return { status: response.status, url: body.url ?? "" };
  });

  expect(link.status).toBe(200);
  const url = decodeURIComponent(link.url);
  expect(url).toContain("accounts.google.com");
  expect(url).toContain("calendar");
  expect(url).toContain("access_type=offline");
  // The critical one: linking must never bounce back through the studio IdP,
  // or the Google profile could become a second identity.
  expect(url).not.toContain("accounts.shikanime.studio");
});
