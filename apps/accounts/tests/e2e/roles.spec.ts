import type { Browser, Page } from "@playwright/test";
import { expect } from "@playwright/test";
import { ownBrowser } from "@shikanime-studio/config/own-browser";
import * as fc from "fast-check";
import { changeDatabase } from "./local-database";
import { signIn } from "./people";
import { leaveGoogleOut, test } from "./without-google";

/** As the first admin is made, with the script. */
const giveRole = (email: string, role: string) =>
  changeDatabase("node", [
    "scripts/give-role.mjs",
    ...["--email", email, "--role", role, "--local"],
  ]);

/** Someone else, in a browser of their own. */
async function someone(browser: Browser, role?: string) {
  const context = await ownBrowser(browser, {
    viewport: { width: 390, height: 844 },
  });
  await leaveGoogleOut(context);
  const page = await context.newPage();
  const { email } = await signIn(page);
  if (role) await giveRole(email, role);
  return { page, email };
}

const [word = "app"] = await fc.sample(fc.stringMatching(/^[a-z]{10}$/), {
  numRuns: 1,
});
const nameOf = (page: Page) => `${word} ${page.viewportSize()?.width ?? 0}`;

/** Asks the server itself, as someone who does not use the pages would. */
const ask = (page: Page, path: string, body: unknown) =>
  page.evaluate(
    async ([where, sent]) => {
      const { status } = await fetch(`/api/auth${where}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: sent,
      });
      return status;
    },
    [path, JSON.stringify(body)] as const,
  );

/** Where an app sends someone to sign in to it. */
const signInTo = (id: string, back: string) =>
  `/api/auth/oauth2/authorize?${new URLSearchParams({
    client_id: id,
    redirect_uri: back,
    response_type: "code",
    scope: "openid profile",
    state: word,
    code_challenge: "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM",
    code_challenge_method: "S256",
  }).toString()}`;

async function register(page: Page, name: string, back: string) {
  await page.goto("/settings/apps");
  await page.getByLabel("Name", { exact: true }).fill(name);
  await page.getByLabel("Addresses to come back to").fill(back);
  await page.getByRole("button", { name: "Register", exact: true }).click();
  await expect(page.getByText(`Copy the secret of ${name} now`)).toBeVisible();
  const id = await page.getByLabel("Client ID").inputValue();
  const secret = await page.getByLabel("Client secret").inputValue();
  return { id, secret };
}

test("someone without a role finds nothing, and is refused", async ({
  browser,
}) => {
  const { page, email } = await someone(browser);
  await page.goto("/settings");
  await expect(
    page.getByRole("link", { name: "Security", exact: true }),
  ).toBeVisible();
  for (const name of ["Apps", "People"]) {
    await expect(page.getByRole("link", { name, exact: true })).toHaveCount(0);
  }
  for (const path of ["apps", "people"]) {
    await page.goto(`/settings/${path}`);
    await expect(page.getByText("This page needs another role")).toBeVisible();
  }

  const app = { redirect_uris: [`https://${word}.example/back`] };
  expect(await ask(page, "/oauth2/create-client", app)).toBe(401);
  const other = await someone(browser);
  await expect(giveRole(other.email, "king")).rejects.toThrow();
  expect(
    await ask(page, "/admin/set-role", { userId: email, role: "admin" }),
  ).toBe(403);
});

test("an admin makes someone a developer, and takes it back", async ({
  browser,
}) => {
  const admin = await someone(browser, "admin");
  const person = await someone(browser);
  await admin.page.goto("/settings/people");

  // Their own role is shown, but only another admin can change it.
  const search = admin.page.getByRole("textbox", {
    name: "Search by email address",
  });
  await search.fill(admin.email);
  const rows = admin.page.getByRole("main").getByRole("listitem");
  await expect(rows).toHaveCount(1);
  await expect(rows.getByRole("combobox")).toBeDisabled();
  const { user } = await admin.page.evaluate(
    () =>
      fetch("/api/auth/get-session").then((r) => r.json()) as Promise<{
        user: { id: string };
      }>,
  );
  for (const userId of [user.id, [user.id]]) {
    const status = await ask(admin.page, "/admin/set-role", {
      userId,
      role: "user",
    });
    expect(status).toBe(403);
  }

  for (const [role, count] of [
    ["Developer", 1],
    ["User", 0],
  ] as const) {
    await search.fill(person.email);
    await expect(rows).toContainText(person.email);
    await rows.getByRole("combobox").click();
    await admin.page.getByRole("option", { name: role, exact: true }).click();
    await expect(rows.getByRole("combobox")).toContainText(role);
    await person.page.goto("/settings");
    await expect(
      person.page.getByRole("link", { name: "Security", exact: true }),
    ).toBeVisible();
    await expect(
      person.page.getByRole("link", { name: "Apps", exact: true }),
    ).toHaveCount(count);
    await expect(
      person.page.getByRole("link", { name: "People", exact: true }),
    ).toHaveCount(0);
  }
});

test("whom an admin searched for is still there after a refresh, and not in the address", async ({
  browser,
}) => {
  const { page, email } = await someone(browser, "admin");
  await page.goto("/settings/people");
  const search = page.getByRole("textbox", { name: "Search by email address" });
  const rows = page.getByRole("main").getByRole("listitem");
  await search.fill(email);
  await expect(rows).toHaveCount(1);
  const kept = () =>
    page.evaluate(
      (text) => JSON.stringify(history.state).includes(text),
      email,
    );
  await expect.poll(kept).toBe(true);
  await expect(page).toHaveURL(/\/settings\/people$/);

  await page.reload();
  await expect(search).toHaveValue(email);
  await expect(rows).toHaveCount(1);
  await page.goto("/settings/profile");
  await page.goBack();
  await expect(search).toHaveValue(email);
});

test("a developer looks after their own app, and an admin after all", async ({
  browser,
}) => {
  // Three people, one after the other.
  test.setTimeout(60_000);
  const developer = await someone(browser, "developer");
  const name = nameOf(developer.page);
  const back = `https://${word}.example/back`;

  await developer.page.goto("/settings/apps");
  await developer.page
    .getByLabel("Addresses to come back to")
    .fill(`http://${word}.example/back`);
  await expect(developer.page.getByRole("alert")).toContainText(
    "Can't be used",
  );

  const { id, secret } = await register(developer.page, name, back);
  const rowOf = (page: Page) =>
    page.getByRole("main").getByRole("listitem").filter({ hasText: name });
  await developer.page
    .getByRole("button", { name: "I have copied it" })
    .click();
  await expect(developer.page.getByLabel("Client secret")).toHaveCount(0);

  // A new secret takes the place of the first.
  const row = rowOf(developer.page).first();
  await row.getByRole("button", { name: "New secret" }).click();
  await developer.page
    .getByRole("alertdialog")
    .getByRole("button", { name: "New secret" })
    .click();
  const renewed = developer.page.getByLabel("Client secret");
  await expect(renewed).toBeVisible();
  expect(await renewed.inputValue()).not.toBe(secret);

  // Another developer has nothing of it.
  const other = await someone(browser, "developer");
  await other.page.goto("/settings/apps");
  await expect(other.page.getByText("No apps yet")).toBeVisible();
  expect(
    await ask(other.page, "/oauth2/client/rotate-secret", { client_id: id }),
  ).toBe(401);

  // People can sign in to it, until an admin switches it off.
  const visitor = await someone(browser);
  await visitor.page.goto(signInTo(id, back));
  await expect(visitor.page).toHaveURL(/\/consent/);

  const admin = await someone(browser, "admin");
  await admin.page.goto("/settings/apps");
  const seen = rowOf(admin.page).first();
  await expect(seen).toContainText(developer.email);
  await expect(seen.getByRole("button", { name: "New secret" })).toBeDisabled();
  await seen.getByRole("button", { name: "Switch off" }).click();
  await admin.page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Switch off" })
    .click();
  await expect(seen.getByText("Off", { exact: true })).toBeVisible();
  await visitor.page.goto(signInTo(id, back));
  await expect(visitor.page).not.toHaveURL(/\/consent/);

  await seen.getByRole("button", { name: "Switch on" }).click();
  await expect(seen.getByText("On", { exact: true })).toBeVisible();
  await visitor.page.goto(signInTo(id, back));
  await expect(visitor.page).toHaveURL(/\/consent/);
});

test("an app added by the script is the studio's, with all its addresses", async ({
  browser,
}, testInfo) => {
  const admin = await someone(browser, "admin");
  const id = `script-${word}`;
  const out = testInfo.outputPath("client.json");
  const addresses = fc.uniqueArray(fc.webAuthority(), {
    minLength: 1,
    maxLength: 3,
  });
  // The first adds it, and the second changes what it has.
  for (const hosts of await fc.sample(addresses, { numRuns: 2 })) {
    const sites = hosts.map((host) => new URL(`https://${host}`).origin);
    const redirects = sites.map((site) => `${site}/api/auth/callback/accounts`);
    await changeDatabase("node", [
      "scripts/register-client.mjs",
      ...["--id", id, "--local", "--out", out],
      ...redirects.flatMap((address) => ["--redirect", address]),
    ]);
    const answer = await admin.page.request.get(
      `/api/auth/oauth2/get-client?client_id=${id}`,
    );
    expect(await answer.json()).toMatchObject({
      redirect_uris: redirects,
      post_logout_redirect_uris: sites,
      reference_id: "studio",
    });
  }
});

test("an admin's tabs fit the narrowest phone", async ({ browser }) => {
  const { page } = await someone(browser, "admin");
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/settings");
  const tabs = page
    .getByRole("navigation", { name: "Accounts on a phone" })
    .getByRole("link");
  await expect(tabs.filter({ hasText: "People" })).toBeVisible();
  const boxes = await tabs.evaluateAll((all) =>
    all.map((tab) => ({
      tab: tab.clientWidth,
      word: tab.querySelector("span")?.scrollWidth ?? 0,
    })),
  );
  expect(boxes).toHaveLength(5);
  for (const { tab, word } of boxes) expect(word).toBeLessThanOrEqual(tab);
});
