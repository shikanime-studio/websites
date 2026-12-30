import { expect, test } from "@playwright/test";
import { developmentSite } from "@shikanime-studio/design/ports";
import { formOf, sentence, write } from "../../../support/tests/e2e/writing";
import { changeDatabase } from "../e2e/local-database";
import { enterApp, person, pressUntil } from "./people";

/** What people think of an app, from who writes it to who looks after it. */

const support = developmentSite("support");

test("feedback reaches the admins, who answer it and put it away", async ({
  browser,
}) => {
  const email = `${crypto.randomUUID()}@example.com`;
  const admin = await person(browser, { email });
  await changeDatabase("node", [
    "scripts/give-role.mjs",
    ...["--email", email, "--role", "admin", "--local"],
  ]);
  await enterApp(admin, "support");

  const writerEmail = `${crypto.randomUUID()}@example.com`;
  const writer = await person(browser, { email: writerEmail });
  await enterApp(writer, "support");
  const message = await sentence("What someone wrote");
  // From the news of an app, here of Accounts.
  await writer.page.goto(`${developmentSite("accounts")}/whats-new`);
  // They are known there, so their address is filled in.
  await expect(formOf(writer.page).email).toHaveValue(writerEmail);
  await write(writer.page, message);
  await formOf(writer.page).send.click();
  await expect(formOf(writer.page).arrived).toBeVisible();

  // The bell says so in any app, here in Accounts.
  const { page } = admin;
  await page.goto(developmentSite("accounts"));
  const news = page.getByRole("link", { name: /Feedback on Accounts/ });
  await pressUntil(page.getByRole("button", { name: /^Notifications/ }), () =>
    expect(news).toBeVisible({ timeout: 15_000 }),
  );
  await news.click();
  await expect(page).toHaveURL(`${support}/inbox`);
  const row = page
    .getByRole("main")
    .getByRole("listitem")
    .filter({ hasText: message });
  await expect(row).toContainText(`Accounts · ${writerEmail}`);
  await expect(
    row.getByRole("link", { name: "Answer by email" }),
  ).toHaveAttribute(
    "href",
    new RegExp(`^mailto:${encodeURIComponent(writerEmail)}`),
  );

  await row.getByRole("button", { name: "Mark as done" }).click();
  await expect(row).toHaveCount(0);
  await page.getByRole("radio", { name: "Done" }).click();
  await expect(row).toBeVisible();
  // The address says which of them is open.
  await page.reload();
  await expect(row).toBeVisible();
  await row.getByRole("button", { name: "Back to read" }).click();
  await expect(row).toHaveCount(0);

  // The way there is on the first page too, for them alone.
  const way = { name: "Read what people wrote" };
  await page.goto(support);
  await page.getByRole("link", way).click();
  await expect(row).toBeVisible();

  await writer.page.goto(`${support}/inbox`);
  await expect(
    writer.page.getByText("You are not allowed to do this."),
  ).toBeVisible();
  await writer.page.goto(support);
  await expect(formOf(writer.page).box).toBeVisible();
  await expect(writer.page.getByRole("link", way)).toHaveCount(0);
});
