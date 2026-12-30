import type { BrowserContext, Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { visit } from "@shikanime-studio/config/offline-tests";
import { unsubscribeLinks } from "../../src/lib/email/unsubscribe-link";
import { secret } from "./secret";
import { signedIn } from "./signed-in";

const emailSwitch = (page: Page) =>
  page.getByRole("switch", { name: "By email" });

/** The local server has no service for email. This says that it does. */
const giveService = (context: BrowserContext) =>
  context.route("**/rpc/", async (route) => {
    const answer = await route.fetch();
    const body = await answer.text();
    await route.fulfill({
      response: answer,
      body: body.replaceAll('"no service"', "null"),
    });
  });

/** Presses the switch, and waits for Accounts to know. */
async function press(page: Page) {
  const answered = page.waitForResponse((response) =>
    Boolean(response.request().postData()?.includes("setEmailNews")),
  );
  await emailSwitch(page).click();
  await (await answered).finished();
}

test("without a service for email the switch says so", async ({
  context,
  page,
}) => {
  await signedIn(context);
  await visit(page, "/preferences");
  const choice = emailSwitch(page);
  await expect(choice).toBeDisabled();
  await expect(async () => {
    await choice.blur();
    await choice.focus();
    await expect(page.getByText(/can't send emails yet/)).toBeVisible({
      timeout: 1000,
    });
  }).toPass();
});

for (const width of [320, 1280]) {
  test(`news by email is turned on and off in a window of ${String(width)}`, async ({
    context,
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 });
    await signedIn(context);
    await giveService(context);
    await visit(page, "/preferences");
    const choice = emailSwitch(page);
    await expect(choice).toBeEnabled();
    await expect(choice).not.toBeChecked();
    await press(page);
    await expect(choice).toBeChecked();
    await page.reload();
    await expect(choice).toBeChecked();
    await press(page);
    await expect(choice).not.toBeChecked();
    await page.reload();
    await expect(choice).toBeEnabled();
    await expect(choice).not.toBeChecked();
  });
}

test("the link of an email ends them, for someone who is not signed in", async ({
  context,
  page,
}) => {
  const { id } = await signedIn(context);
  await giveService(context);
  await visit(page, "/preferences");
  await press(page);
  await expect(emailSwitch(page)).toBeChecked();
  const cookies = await context.cookies();
  await context.clearCookies();

  const link = `/unsubscribe/${unsubscribeLinks(secret).tokenOf(id)}`;
  // To open it is not enough: mail programs do that too.
  await page.goto(link);
  await expect(
    page.getByRole("heading", { name: "Stop notifications by email?" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Stop these emails" }).click();
  await expect(
    page.getByRole("heading", { name: "No more notifications by email" }),
  ).toBeVisible();

  await context.addCookies(cookies);
  await page.goto("/preferences");
  await expect(emailSwitch(page)).toBeEnabled();
  await expect(emailSwitch(page)).not.toBeChecked();
});

test("a mail program ends them by itself, and a wrong link ends nothing", async ({
  context,
  page,
}) => {
  const { id } = await signedIn(context);
  await giveService(context);
  await visit(page, "/preferences");
  await press(page);
  await expect(emailSwitch(page)).toBeChecked();
  const post = (token: string) =>
    context.request.post(`/unsubscribe/${token}`, {
      form: { "List-Unsubscribe": "One-Click" },
      maxRedirects: 0,
    });
  const wrong = unsubscribeLinks(randomUUID()).tokenOf(id);
  expect((await post(wrong)).status()).toBe(404);
  await page.reload();
  await expect(emailSwitch(page)).toBeChecked();
  const right = unsubscribeLinks(secret).tokenOf(id);
  expect((await post(right)).status()).toBe(204);
  await page.reload();
  await expect(emailSwitch(page)).toBeEnabled();
  await expect(emailSwitch(page)).not.toBeChecked();

  await page.goto(`/unsubscribe/${wrong}`);
  await page.getByRole("button", { name: "Stop these emails" }).click();
  await expect(
    page.getByRole("heading", { name: "This link doesn't work" }),
  ).toBeVisible();
});
