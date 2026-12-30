import type { Page } from "@playwright/test";
import { expect } from "@playwright/test";
import { changeDatabase } from "./local-database";

/** Who has a drive in Transfert, as `scripts/start-client.mjs` says. */
export const DRIVE_OWNER = "project-owner@example.test";

const PASSWORD = "playwright-password-123";
export const NAME = "Playwright User";

/** Each test gets its own identity so parallel runs never share a session. */
function identity() {
  const id = crypto.randomUUID();
  return {
    email: `playwright-${id}@example.test`,
    password: PASSWORD,
    name: NAME,
  };
}

/**
 * A click before the page is alive does nothing, and gives no error. The first
 * page of a new development server takes its time: the app is compiled then. Its
 * network may never be quiet, so this looks at the page instead.
 */
export async function whenAlive(page: Page) {
  await expect
    .poll(
      () =>
        page
          .evaluate(() =>
            [...document.querySelectorAll("button")].some((button) =>
              Object.keys(button).some((key) => key.startsWith("__reactProps")),
            ),
          )
          // The page was left, or a new server loads it again.
          .catch(() => false),
      { timeout: 20_000 },
    )
    .toBe(true);
}

/**
 * Creates the test identity once, then reuses it on later runs. The calls run
 * from the page so they carry the Origin header and real session cookies.
 */
export async function signIn(
  page: Page,
  given: Partial<ReturnType<typeof identity>> = {},
): Promise<ReturnType<typeof identity>> {
  const who = { ...identity(), ...given };
  await page.goto("/login");
  const result = await page.evaluate(async ({ email, password, name }) => {
    const post = (path: string, body: unknown) =>
      fetch(path, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
    const signUp = await post("/api/auth/sign-up/email", {
      email,
      password,
      name,
    });
    if (signUp.ok) {
      return { status: signUp.status, body: "" };
    }
    const signIn = await post("/api/auth/sign-in/email", { email, password });
    return { status: signIn.status, body: await signIn.text() };
  }, who);
  expect(result.status, result.body).toBe(200);
  return who;
}

/** As Google does, which says that an address is really theirs. */
export const checkAddress = (email: string) =>
  changeDatabase("pnpm", [
    ...["exec", "wrangler", "d1", "execute", "accounts", "--local"],
    "--command",
    `update user set email_verified = 1 where email = '${email}'`,
  ]);
