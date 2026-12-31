import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import { whenAlive } from "@shikanime-studio/config/when-alive";
import * as fc from "fast-check";
import { idOfSortie, person, plan } from "../testings/people";

/** What someone reads when Sorties can't do what they ask. */

const word = fc.stringMatching(/^[A-Z][a-z]{2,9}$/);
const people = fc.uniqueArray(word, { minLength: 2, maxLength: 2 });
const titles = fc.stringMatching(/^[A-Z][a-z]{11,15}$/);

test("the number of a sortie of someone else leads nowhere", async ({
  browser,
}) => {
  const [host, other] = await generated("Who", people);
  const title = await generated("Title", titles);
  await plan(await person(browser, host!), { title });
  const { page } = await person(browser, other!);
  await page.goto(`/sorties/${await idOfSortie(title)}`);
  await expect(
    page.getByRole("heading", { name: "This page doesn't exist" }),
  ).toBeVisible();
  await expect(page.locator("body")).not.toContainText(title);
});

test("notes that were not saved say why, and can be saved again", async ({
  browser,
}) => {
  const [name] = await generated("Who", people);
  const notes = await generated("The notes", titles);
  const host = await person(browser, name!);
  const { page } = host;
  await plan(host, { title: "Lanterns" });
  await whenAlive(page);
  const field = page.getByRole("textbox", { name: "Notes" });
  const save = page.getByRole("button", { name: "Save the notes" });
  await field.fill(notes);
  await page.route("**/rpc/", (route) => route.abort());
  await save.click();
  await expect(
    page.getByText("The server did not answer").first(),
  ).toBeVisible();
  await expect(field).toHaveValue(notes);
  await page.unroute("**/rpc/");
  await save.click();
  await expect(page.getByText("The notes are saved.").first()).toBeVisible();
});
