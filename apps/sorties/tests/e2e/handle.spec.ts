import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import { ownBrowser } from "@shikanime-studio/config/own-browser";
import { developmentSite } from "@shikanime-studio/design/ports";
import * as fc from "fast-check";
import { savePage, whenAlive } from "./people";
import { studioPerson } from "./studio-people";

/** The handle of someone is kept by Accounts, and is where their page is. */

const accounts = developmentSite("accounts");
const phone = { viewport: { width: 360, height: 720 }, hasTouch: true };

const word = fc.stringMatching(/^[A-Z][a-z]{5,9}$/);
const people = fc.uniqueArray(word, { minLength: 2, maxLength: 2 });
const handles = fc.uniqueArray(fc.stringMatching(/^[a-z0-9]{12}$/), {
  minLength: 2,
  maxLength: 2,
});

/** Chooses it in Accounts, as the link on the page of Sorties leads to. */
async function choose(page: Page, handle: string, answer: string) {
  await page.goto(`${accounts}/settings/profile`);
  await whenAlive(page);
  const field = page.getByRole("textbox", { name: /^Handle/ });
  await field.fill(handle);
  await field.press("Enter");
  await expect(page.getByText(answer, { exact: true })).toBeVisible();
}

test("a page is at the handle that someone has in Accounts", async ({
  browser,
}) => {
  test.setTimeout(180_000);
  const [ownerName, otherName] = await generated("Who", people);
  const [first, second] = await generated("The handles", handles);
  const owner = await studioPerson(browser, ownerName!, phone);
  const other = await studioPerson(browser, otherName!, phone);
  const headline = `Portraits by ${ownerName!}`;

  await savePage(owner, headline);
  await expect(owner.page.getByText("None yet")).toBeVisible();
  await expect(
    owner.page.getByRole("link", { name: "Choose it in Accounts" }),
  ).toHaveAttribute("href", `${accounts}/settings/profile`);

  await choose(owner.page, first!.toUpperCase(), "Saved");
  await owner.page.goto("/profile");
  await expect(owner.page.getByText(`@${first!}`)).toBeVisible();

  const visitor = await (await ownBrowser(browser)).newPage();
  await visitor.goto(`/${first!}`);
  await expect(visitor.getByText(headline)).toBeVisible();

  // Nobody else can have it, until its owner has another.
  await choose(other.page, first!, "This handle is taken.");
  await choose(owner.page, second!, "Saved");
  await visitor.goto(`/${second!}`);
  await expect(visitor.getByText(headline)).toBeVisible();
  await visitor.goto(`/${first!}`);
  await expect(
    visitor.getByRole("heading", { name: "This page doesn't exist" }),
  ).toBeVisible();
  await expect(visitor.getByText(headline)).toHaveCount(0);

  await savePage(other, "Someone else");
  await choose(other.page, first!, "Saved");
  await visitor.goto(`/${first!}`);
  await expect(visitor.getByText("Someone else")).toBeVisible();
});
