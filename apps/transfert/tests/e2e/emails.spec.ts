import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import { expectFitForPhone, phone } from "@shikanime-studio/config/phone-page";
import * as fc from "fast-check";
import { answerCalls, loseCalls } from "../testings/calls";
import { signIn } from "../testings/people";
import {
  choose,
  openSending,
  ready,
  sendAsSomeoneNew,
  smallFiles,
} from "../testings/sending";

/**
 * Sending a link by email, and by handle. The local server writes the emails to
 * files, and has no Accounts to ask about handles.
 */

test.use(phone());

const word = fc.stringMatching(/^[a-z][a-z0-9]{2,8}$/);
const people = fc.uniqueArray(
  fc.tuple(word, word).map(([name, host]) => `${name}@${host}.com`),
  { minLength: 2, maxLength: 4 },
);

const to = (page: Page) => page.getByRole("textbox", { name: "Send it to" });
const added = (page: Page) =>
  page.getByRole("list", { name: "Gets the link" }).getByRole("listitem");
const emails = (page: Page) => page.getByRole("list", { name: "Sent to" });
const send = (page: Page) =>
  page.getByRole("button", { name: "Send", exact: true });

test("a link is emailed as it is made, and the list says to how many", async ({
  page,
}) => {
  const [first, ...others] = await generated("The people", people);
  await signIn(page);
  await openSending(page);
  await choose(page, await generated("The files", smallFiles(1, 3)));
  // Each is added, but for the last: it counts as it is.
  for (const one of others) {
    await to(page).fill(one);
    await page.getByRole("button", { name: "Add", exact: true }).click();
    await expect(to(page)).toBeFocused();
    await expect(to(page)).toHaveValue("");
  }
  await expect(added(page)).toHaveText(others);
  await to(page).fill(first!);
  await expectFitForPhone(page);
  await send(page).click();
  await expect(ready(page)).toBeVisible();
  for (const one of [first!, ...others]) {
    await expect(
      emails(page).getByRole("listitem").filter({ hasText: one }),
    ).toContainText("Sent.");
  }
  await expect(page.getByRole("button", { name: "Copy link" })).toBeEnabled();
  await expectFitForPhone(page);
  // The list of links says it too, also another day.
  await page.goto("/", { waitUntil: "networkidle" });
  await expect(
    page.getByText(new RegExp(`Sent to ${String(others.length + 1)} people`)),
  ).toBeVisible();
});

test("what is no address is named before anything is sent", async ({
  page,
}) => {
  const [right] = await generated("The people", people);
  const wrong = `${await generated("What is no address", word)}@`;
  await signIn(page);
  await openSending(page);
  await choose(page, await generated("The files", smallFiles(1, 1)));
  await to(page).fill(right!);
  await to(page).press("Enter");
  await to(page).fill(wrong);
  await expect(page.getByRole("alert")).toHaveCount(0);
  await to(page).press("Enter");
  await expect(
    page
      .getByRole("alert")
      .getByText(`${wrong} is no email address or @handle.`),
  ).toBeVisible();
  await expect(send(page)).toBeDisabled();
  await expect(added(page)).toHaveText([right!]);
  await to(page).fill("");
  await expect(send(page)).toBeEnabled();
  // Without anyone left, it makes only a link.
  await page.getByRole("button", { name: `Remove ${right!}` }).click();
  await expect(added(page)).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Get a link" })).toBeEnabled();
});

test("who can't be reached is told, and tried again", async ({ page }) => {
  const everyone = await generated("The people", people);
  await sendAsSomeoneNew(page, await generated("The files", smallFiles(1, 1)));
  const got = new Set<string>();
  const outcomes = () =>
    everyone.map((address) => ({
      address,
      outcome: got.has(address) ? "sent" : "unreachable",
    }));
  let asked: string[] = [];
  // A service that takes the first email, and all of them later.
  await answerCalls(page, {
    emailTransfer: ({ addresses }: { addresses: string[] }) => {
      asked = addresses;
      for (const one of got.size === 0 ? asked.slice(0, 1) : asked) {
        got.add(one);
      }
      return outcomes();
    },
    listMyTransfers: async (_, real) => {
      const rows: object[] = await real();
      const recipients = got.size === 0 ? [] : outcomes();
      return rows.map((row) => ({ ...row, recipients }));
    },
  });
  await page.goto("/", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: /^Send the link to / }).click();
  // A list from elsewhere is pasted, a line for each.
  await to(page).evaluate((field, text) => {
    const clipboardData = new DataTransfer();
    clipboardData.setData("text", text);
    field.dispatchEvent(
      new ClipboardEvent("paste", {
        clipboardData,
        bubbles: true,
        cancelable: true,
      }),
    );
  }, everyone.join("\n"));
  await expect(added(page)).toHaveText(everyone);
  await send(page).click();
  await expect(emails(page).getByText("Sent.", { exact: true })).toHaveCount(1);
  await expect(
    emails(page).getByText("Not sent: Transfert can't email this address yet."),
  ).toHaveCount(everyone.length - 1);
  await expectFitForPhone(page);

  await page.getByRole("button", { name: "Try again" }).click();
  await expect(emails(page).getByText("Sent.", { exact: true })).toHaveCount(
    everyone.length,
  );
  expect(asked).toEqual(everyone.slice(1));
  await expect(page.getByRole("button", { name: "Try again" })).toHaveCount(0);
});

test("a handle stands beside addresses, and each says what went wrong", async ({
  page,
}) => {
  const [someone] = await generated("The people", people);
  const [there, muted, nobody] = await generated(
    "The handles",
    fc.uniqueArray(word, { minLength: 3, maxLength: 3 }),
  );
  await sendAsSomeoneNew(page, await generated("The files", smallFiles(1, 1)));
  const outcomes: Record<string, string> = {
    [`@${there!}`]: "sent",
    [`@${muted!}`]: "refused",
    [`@${nobody!}`]: "nobody",
    [someone!]: "sent",
  };
  let said: object[] = [];
  await answerCalls(page, {
    emailTransfer: ({ addresses }: { addresses: string[] }) => {
      said = addresses.map((address) => ({
        address,
        outcome: outcomes[address],
      }));
      return said;
    },
    listMyTransfers: async (_, real) => {
      const rows: object[] = await real();
      return rows.map((row) => ({ ...row, recipients: said }));
    },
  });
  await page.goto("/", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: /^Send the link to / }).click();
  // With an @ or without, and as the keyboard of a phone writes it.
  for (const one of [`@${there!}`, `${muted!} `, someone!]) {
    await to(page).fill(one);
    await to(page).press("Enter");
  }
  await to(page).fill(nobody!);
  await expect(added(page)).toHaveText([`@${there!}`, `@${muted!}`, someone!]);
  await expectFitForPhone(page);
  await send(page).click();
  const line = (of: string) =>
    emails(page).getByRole("listitem").filter({ hasText: of });
  await expect(line(`@${there!}`)).toContainText(
    "Sent to their notifications.",
  );
  await expect(line(`@${muted!}`)).toContainText("they get no notifications");
  await expect(line(`@${nobody!}`)).toContainText("nobody has this handle");
  await expect(line(someone!)).toContainText("Sent.");
  await expectFitForPhone(page);
});

test("without a connection nothing is lost, and the page says why", async ({
  page,
}) => {
  const [someone] = await generated("The people", people);
  await sendAsSomeoneNew(page, await generated("The files", smallFiles(1, 1)));
  await page.goto("/", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: /^Send the link to / }).click();
  await to(page).fill(someone!);
  await loseCalls(page, "emailTransfer");
  await send(page).click();
  await expect(
    page.locator("[data-toast-id]", { hasText: "Check your connection" }),
  ).toBeVisible();
  await expect(to(page)).toHaveValue(someone!);
});
