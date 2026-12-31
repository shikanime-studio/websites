import type { Locator } from "@playwright/test";
import { expect, test } from "@playwright/test";
import {
  expectPointed,
  goTo,
  lookFor,
} from "@shikanime-studio/config/studio-search";
import { developmentSite } from "@shikanime-studio/design/ports";
import {
  formOf,
  sentence,
  write,
} from "../../../support/tests/testings/writing";
import {
  enterApp,
  menuOf,
  person,
  pressUntil,
  wayIn,
} from "../testings/people";
import { giveRole } from "../testings/scripts";

/** A ticket, from who writes it to who treats it, and back. */

const support = developmentSite("support");

test("someone is known by their account, and answered in their ticket", async ({
  browser,
}) => {
  const email = `${crypto.randomUUID()}@example.com`;
  const helper = await person(browser, { email });
  await giveRole(email, "support");
  await enterApp(helper, "support");

  const writerEmail = `${crypto.randomUUID()}@example.com`;
  const writer = await person(browser, { email: writerEmail });
  const message = await sentence("What someone wrote");
  // From the news of an app, here of Accounts. They never opened Support.
  await writer.page.goto(`${developmentSite("accounts")}/whats-new`);
  const ticketOf = (main: Locator) =>
    main.getByRole("region", { name: message });
  const { arrived, box, email: address, form, send } = formOf(writer.page);
  await expect(form).toContainText(writerEmail);
  await expect(address).toHaveCount(0);
  await write(writer.page, message);
  await send.click();
  await expect(arrived).toHaveText(
    "Thank you. It reached us. We answer in your ticket.",
  );
  await expect(box).toHaveCount(0);
  await expect(form).toContainText(message);

  // The bell of the helper says so in any app, here in Accounts.
  const { page } = helper;
  const main = page.getByRole("main");
  await page.goto(developmentSite("accounts"));
  const told = page.getByRole("link", { name: /New ticket on Accounts/ });
  await pressUntil(page.getByRole("button", { name: /^Notifications/ }), () =>
    expect(told).toBeVisible({ timeout: 15_000 }),
  );
  await told.click();
  await expect(page).toHaveURL(`${support}/inbox`);
  await main.getByRole("link", { name: message }).click();
  await expect(page.getByRole("heading", { name: message })).toBeVisible();
  const answer = await sentence("What the studio answered");
  await main.getByRole("textbox", { name: /^Your answer/ }).fill(answer);
  await main.getByRole("button", { name: "Send" }).click();
  await expect(main.getByRole("log")).toContainText(answer);
  // Who answers first looks after it.
  await expect(ticketOf(main).getByRole("combobox")).not.toContainText(
    "Nobody yet",
  );
  await expect(ticketOf(main)).toContainText("Answered");

  // The one who wrote hears of it, and goes on there.
  await writer.page.reload();
  const answered = writer.page.getByRole("link", {
    name: /The studio answered you about Accounts/,
  });
  await pressUntil(
    writer.page.getByRole("button", { name: /^Notifications/ }),
    () => expect(answered).toBeVisible({ timeout: 15_000 }),
  );
  // Accounts introduced them already, so it does not ask whether Support may
  // know them.
  await writer.page.goto(support);
  await pressUntil(wayIn(writer.page), () =>
    expect(menuOf(writer)).toBeVisible({ timeout: 15_000 }),
  );
  const theirs = writer.page.getByRole("main");
  await theirs.getByRole("link", { name: message }).click();
  await expect(theirs.getByRole("log")).toContainText(answer);
  const more = await sentence("What they wrote then");
  await theirs.getByRole("textbox", { name: "Write more" }).fill(more);
  await theirs.getByRole("button", { name: "Send" }).click();
  await expect(theirs.getByRole("log")).toContainText(more);
  await expect(ticketOf(theirs)).toContainText("Waiting for us");
  await theirs.getByRole("button", { name: "Close the ticket" }).click();
  await expect(
    theirs.getByRole("button", { name: "Open it again" }),
  ).toBeVisible();

  // It is put away for the helper too, and the address says what is shown.
  await page.goto(`${support}/inbox?show=closed&whose=me`);
  await expect(main.getByRole("link", { name: message })).toBeVisible();

  // Everyone else's stay closed to them, also by address.
  const { pathname } = new URL(writer.page.url());
  await writer.page.goto(`${support}/inbox`);
  await expect(
    writer.page.getByText("You are not allowed to do this."),
  ).toBeVisible();
  const other = await person(browser, {
    email: `${crypto.randomUUID()}@example.com`,
  });
  await enterApp(other, "support");
  await other.page.goto(`${support}${pathname}`);
  await expect(
    other.page.getByText("There is no such ticket, or it isn't yours."),
  ).toBeVisible();

  // What is sent on Support itself is theirs at once.
  await other.page.goto(support);
  const own = await sentence("What was sent on Support");
  await write(other.page, own);
  await formOf(other.page).send.click();
  const ticket = other.page.getByRole("main").getByRole("link", { name: own });
  await expect(ticket).toBeVisible();

  // The search shows where it is, and opens it.
  await lookFor(other.page, own);
  await expectPointed(other.page, ticket, "marked");
  await goTo(other.page, own, own);
  await expect(other.page.getByRole("heading", { name: own })).toBeVisible();
});
