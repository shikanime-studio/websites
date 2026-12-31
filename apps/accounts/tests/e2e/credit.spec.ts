import type { Page } from "@playwright/test";
import { Buffer } from "node:buffer";
import { expect, test } from "@playwright/test";
import { AddedEurosSchema } from "@shikanime-studio/accounts-sdk/own-credit";
import { generated } from "@shikanime-studio/config/generated";
import * as fc from "fast-check";
import {
  paidEvent,
  refundedEvent,
  signatureOf,
} from "../../src/testings/stripe";
import { webhookSecret } from "../testings/secret";
import { signIn } from "../testings/sign-in";

/** Adding credit, with what Stripe does played by the test. */

test.beforeEach(async ({ context, page }) => {
  await context.route("https://accounts.google.com/**", (route) =>
    route.abort(),
  );
  await page.setViewportSize({ width: 320, height: 640 });
});

const credit = (page: Page) => page.getByRole("region", { name: "Credit" });
const euros = () =>
  generated("Euros", fc.constantFrom(...AddedEurosSchema.literals));

/** Says it as Stripe does, apart from the page. */
const stripeSays = async (page: Page, body: string) => {
  const answer = await page.request.post("/api/stripe", {
    data: Buffer.from(body),
    headers: {
      "content-type": "application/json",
      "stripe-signature": signatureOf(body, undefined, webhookSecret),
    },
  });
  expect(answer.status()).toBe(204);
};

/** Lets Accounts start payments, that Stripe takes without a question. */
async function playStripe(page: Page, session: string) {
  const url = `https://checkout.stripe.com/c/pay/${session}`;
  await page.route("**/rpc/", async (route) => {
    const [call] = [route.request().postDataJSON()].flat();
    if (call.tag !== "addCredit") return route.fallback();
    const exit = { _tag: "Success", value: { url } };
    return route.fulfill({
      json: [{ _tag: "Exit", requestId: call.id, exit }],
    });
  });
  const { origin } = new URL(page.url());
  await page.route(url, (route) =>
    route.fulfill({
      status: 303,
      headers: { location: `${origin}/settings/usage?paid=${session}` },
    }),
  );
}

test("someone adds credit, sees it arrive, and is refunded", async ({
  page,
}) => {
  test.setTimeout(60_000);
  await signIn(page);
  const { user } = await (
    await page.request.get("/api/auth/get-session")
  ).json();
  await page.goto("/settings/usage");
  await expect(credit(page).getByText("€0.00 left")).toBeVisible({
    timeout: 20_000,
  });

  const amount = await euros();
  const paid = {
    ...{ session: `cs_test_${user.id}`, payment: `pi_${user.id}` },
    ...{ person: user.id, cents: amount * 100 },
  };
  await playStripe(page, paid.session);
  await credit(page)
    .getByRole("button", { name: `Add €${amount}`, exact: true })
    .click();
  await expect(
    credit(page).getByText("Your payment is on its way"),
  ).toBeVisible();

  await stripeSays(page, paidEvent(paid));
  await expect(credit(page).getByText(`€${amount}.00 left`)).toBeVisible();
  await expect(credit(page).getByText(`+€${amount}.00`)).toBeVisible();
  await expect(page).toHaveURL(/\/settings\/usage$/);
  const width = await page.evaluate(() => document.body.scrollWidth);
  expect(width).toBeLessThanOrEqual(320);

  await stripeSays(page, refundedEvent(paid.payment, paid.cents));
  await page.reload();
  await expect(credit(page).getByText("€0.00 left")).toBeVisible();
  await expect(credit(page).getByText("Refunded")).toBeVisible();
});

test("someone is told when Stripe takes no payments", async ({ page }) => {
  await signIn(page);
  await page.goto("/settings/usage");
  // The key of this run is not a real one, so Stripe refuses it.
  await credit(page)
    .getByRole("button", { name: `Add €${await euros()}`, exact: true })
    .click({ timeout: 20_000 });
  await expect(
    page
      .getByRole("region", { name: "Notifications" })
      .getByText("Stripe did not answer"),
  ).toBeVisible({ timeout: 15_000 });
  await expect(page).toHaveURL(/\/settings\/usage$/);
});

test("a payment that never comes is not waited for", async ({ page }) => {
  await page.clock.install();
  await signIn(page);
  await page.goto("/settings/usage?paid=cs_test_of_nobody");
  await expect(
    credit(page).getByText("Your payment is on its way"),
  ).toBeVisible({ timeout: 20_000 });
  await page.clock.fastForward(61_000);
  await expect(credit(page).getByText("If you just paid")).toBeVisible();
});

test("someone is told when their credit can't be read", async ({ page }) => {
  await signIn(page);
  await page.route("**/rpc/", (route) => {
    const calls = [route.request().postDataJSON()].flat();
    return calls.some(({ tag }) => tag === "getCredit")
      ? route.fulfill({ status: 500 })
      : route.fallback();
  });
  await page.goto("/settings/usage");
  await expect(page.getByRole("main").getByRole("alert")).toBeVisible({
    timeout: 20_000,
  });
  await expect(credit(page)).toBeHidden();
});
