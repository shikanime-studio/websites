import type { Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { goOffline, visit } from "@shikanime-studio/config/offline-tests";
import { chooseInNavbar } from "@shikanime-studio/config/settings-page";
import { Redacted } from "effect";
import { unsubscribeLinks } from "../../src/lib/email/unsubscribe-link";
import { secret } from "../testings/secret";
import { signedIn } from "../testings/signed-in";

const emailSwitch = (page: Page) =>
  page.getByRole("switch", { name: "By email" });

/** Presses the switch, and waits for Accounts to know. */
async function press(page: Page) {
  const answered = page.waitForResponse((response) =>
    Boolean(response.request().postData()?.includes("setEmailNews")),
  );
  await emailSwitch(page).click();
  await (await answered).finished();
}

test("an address that gets no email yet leaves the switch grey, and says why", async ({
  context,
  page,
}) => {
  await signedIn(context);
  await visit(page, "/preferences?section=notifications");
  // As Cloudflare answers for an address that is not confirmed there.
  await context.route("**/rpc/news-places/", async (route) => {
    const asked = route.request().postData() ?? "";
    if (!asked.includes("setEmailNews")) return route.fallback();
    const answer = await route.fetch();
    const said = JSON.stringify(await answer.json());
    const refused = said.replace(
      /"exit":\{"_tag":"Success"[^}]*\}/,
      '"exit":{"_tag":"Failure","cause":[{"_tag":"Fail","error":{"_tag":"AddressRefused"}}]}',
    );
    expect(refused).not.toBe(said);
    await route.fulfill({ response: answer, body: refused });
  });
  const choice = emailSwitch(page);
  await expect(choice).toBeEnabled();
  await choice.click();
  await expect(choice).toBeDisabled();
  await expect(choice).not.toBeChecked();
  await expect(
    page
      .getByRole("alert")
      .getByText(/can't send emails to your address/)
      .first(),
  ).toBeVisible();
});

test("what Accounts has to hear of is greyed without a connection", async ({
  context,
  page,
}) => {
  await signedIn(context);
  await visit(page, "/preferences?section=notifications");
  await expect(emailSwitch(page)).toBeEnabled();
  await goOffline(context);
  await expect(emailSwitch(page)).toBeDisabled();
  await context.setOffline(false);
  await expect(emailSwitch(page)).toBeEnabled();
});

for (const width of [320, 1280]) {
  test(`news by email is turned on and off in a window of ${String(width)}`, async ({
    context,
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 });
    await signedIn(context);
    await visit(page, "/preferences?section=notifications");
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

test("the emails follow the language, which is chosen in the header", async ({
  context,
  page,
}) => {
  await signedIn(context);
  await visit(page, "/preferences?section=notifications");
  await press(page);
  await expect(emailSwitch(page)).toBeChecked();
  const told = page.waitForRequest((request) =>
    /"setEmailNews".*"language":"fr"/.test(request.postData() ?? ""),
  );
  await chooseInNavbar(page, "Français");
  await told;
});

test("the link of an email ends them, for someone who is not signed in", async ({
  context,
  page,
}) => {
  const { id } = await signedIn(context);
  await visit(page, "/preferences?section=notifications");
  await press(page);
  await expect(emailSwitch(page)).toBeChecked();
  const cookies = await context.cookies();
  await context.clearCookies();

  const link = `/unsubscribe/${unsubscribeLinks(Redacted.make(secret)).tokenOf(id)}`;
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
  await page.goto("/preferences?section=notifications");
  await expect(emailSwitch(page)).toBeEnabled();
  await expect(emailSwitch(page)).not.toBeChecked();
});

test("a mail program ends them by itself, and a wrong link ends nothing", async ({
  context,
  page,
}) => {
  const { id } = await signedIn(context);
  await visit(page, "/preferences?section=notifications");
  await press(page);
  await expect(emailSwitch(page)).toBeChecked();
  const post = (token: string) =>
    context.request.post(`/unsubscribe/${token}`, {
      form: { "List-Unsubscribe": "One-Click" },
      maxRedirects: 0,
    });
  const wrong = unsubscribeLinks(Redacted.make(randomUUID())).tokenOf(id);
  expect((await post(wrong)).status()).toBe(404);
  await page.reload();
  await expect(emailSwitch(page)).toBeChecked();
  const right = unsubscribeLinks(Redacted.make(secret)).tokenOf(id);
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
