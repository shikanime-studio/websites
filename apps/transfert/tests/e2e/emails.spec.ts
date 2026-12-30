import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import { expectFitForPhone, phone } from "@shikanime-studio/config/phone-page";
import * as fc from "fast-check";
import { signIn } from "./people";
import {
  choose,
  openSending,
  ready,
  sendAsSomeoneNew,
  smallFiles,
} from "./sending";

/** Sending a link by email. The local server has no service for it. */

test.use(phone());

const word = fc.stringMatching(/^[a-z][a-z0-9]{2,8}$/);
const people = fc.uniqueArray(
  fc.tuple(word, word).map(([name, host]) => `${name}@${host}.com`),
  { minLength: 2, maxLength: 4 },
);

const to = (page: Page) => page.getByLabel("Email it to", { exact: true });
const emails = (page: Page) => page.getByRole("list", { name: "Emails" });
const send = (page: Page) =>
  page.getByRole("button", { name: "Send", exact: true });

test("without a service for email everyone's address says so, and the link is there", async ({
  page,
}) => {
  const [first, ...others] = await generated("The people", people);
  await signIn(page);
  await openSending(page);
  await choose(page, await generated("The files", smallFiles(1, 3)));
  await to(page).fill([first, ...others].join(", "));
  await expectFitForPhone(page);
  await send(page).click();
  await expect(ready(page)).toBeVisible();
  for (const one of [first!, ...others]) {
    await expect(
      emails(page).getByRole("listitem").filter({ hasText: one }),
    ).toContainText("Not sent: Transfert can't send emails yet.");
  }
  await expect(page.getByText(/The link works all the same/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Copy link" })).toBeEnabled();
  await expectFitForPhone(page);
  // The list of links says it too, also another day.
  await page.goto("/", { waitUntil: "networkidle" });
  await expect(
    page.getByText(
      new RegExp(`Emailed to ${String(others.length + 1)} people`),
    ),
  ).toBeVisible();
});

test("what is no address is named before anything is sent", async ({
  page,
}) => {
  const [right] = await generated("The people", people);
  const wrong = await generated("What is no address", word);
  await signIn(page);
  await openSending(page);
  await choose(page, await generated("The files", smallFiles(1, 1)));
  await to(page).fill(`${right!} ${wrong}`);
  await expect(
    page.getByRole("alert").getByText(`${wrong} is not an email address.`),
  ).toBeVisible();
  await expect(send(page)).toBeDisabled();
  await to(page).fill(right!);
  await expect(send(page)).toBeEnabled();
});

test("a link that is there is emailed, and who got nothing is tried again", async ({
  page,
}) => {
  const everyone = await generated("The people", people);
  await sendAsSomeoneNew(page, await generated("The files", smallFiles(1, 1)));
  const got = new Set<string>();
  const outcomes = () =>
    everyone.map((email) => ({
      email,
      outcome: got.has(email) ? "sent" : "unavailable",
    }));
  let asked: string[] = [];
  // A service that takes the first email, and all of them later.
  await page.route("**/api/transfers/*/emails", async (route) => {
    ({ addresses: asked } = route.request().postDataJSON());
    for (const one of got.size === 0 ? asked.slice(0, 1) : asked) got.add(one);
    await route.fulfill({ json: outcomes() });
  });
  await page.route("**/api/transfers", async (route) => {
    const answer = await route.fetch();
    const rows: object[] = await answer.json();
    await route.fulfill({
      json: rows.map((row) => ({
        ...row,
        recipients: got.size === 0 ? [] : outcomes(),
      })),
    });
  });
  await page.goto("/", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: /^Email the link to / }).click();
  await to(page).fill(everyone.join("\n"));
  await page.getByRole("button", { name: "Send email" }).click();
  await expect(emails(page).getByText("Sent.", { exact: true })).toHaveCount(1);
  await expect(
    emails(page).getByText(/email service did not answer/),
  ).toHaveCount(everyone.length - 1);
  await expectFitForPhone(page);

  await page.getByRole("button", { name: "Try again" }).click();
  await expect(emails(page).getByText("Sent.", { exact: true })).toHaveCount(
    everyone.length,
  );
  expect(asked).toEqual(everyone.slice(1));
  await expect(page.getByRole("button", { name: "Try again" })).toHaveCount(0);
});

test("without a connection nothing is lost, and the page says why", async ({
  page,
}) => {
  const [someone] = await generated("The people", people);
  await sendAsSomeoneNew(page, await generated("The files", smallFiles(1, 1)));
  await page.goto("/", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: /^Email the link to / }).click();
  await to(page).fill(someone!);
  await page.route("**/api/transfers/*/emails", (route) => route.abort());
  await page.getByRole("button", { name: "Send email" }).click();
  await expect(
    page.locator("[data-toast-id]", { hasText: "Check your connection" }),
  ).toBeVisible();
  await expect(to(page)).toHaveValue(someone!);
});
